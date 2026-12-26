// ---------- Pokémon vivos (Pokemon / PokemonAnimations): sprite animado quando existe (GIFs do Pokémon Showdown no
// repositório PokeAPI/sprites, com piscar, orelhas e cauda de cada espécie) + uma camada procedural que respeita o corpo:
// respiração, flutuar, nadar, serpentear, troca de peso, pequenos gestos de personalidade e partículas do tipo.
// Combate: preparação, recuo ao levar dano, vitória, felicidade e surpresa. Tudo com delta time num único rAF.
const PokeAnim = (() => {
  // Só 2D (pixel art). Fontes, em ordem: PokeAPI Black/White animado (até #649, com CORS), Showdown gen5ani (pixel art
  // animada no estilo B/W), Showdown gen5 parado (pixel art B/W de todas as gerações, animada aqui em passos de pixel) e,
  // por último, o sprite parado do site. Os modelos 3D (Showdown "ani" e PokeAPI other/showdown) não são mais usados.
  const SD = 'https://play.pokemonshowdown.com/sprites/', PA = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const live = new Map(), fxC = new Map(), found = new Map();
  let raf = 0, last = 0;
  const TAU = Math.PI * 2, R = Math.random;
  // hosts que não mandam CORS: carrega sem crossOrigin (não dá para medir a base pelos pixels, mas mostra igual)
  const noCors = new Set((() => { try { return JSON.parse(localStorage.getItem('pa-nocors') || '[]'); } catch (e) { return []; } })());
  const miss = (() => { try { return new Set(JSON.parse(sessionStorage.getItem('pa-miss') || '[]')); } catch (e) { return new Set(); } })();
  const keep = () => { try { localStorage.setItem('pa-nocors', JSON.stringify([...noCors])); sessionStorage.setItem('pa-miss', JSON.stringify([...miss].slice(-600))); } catch (e) {} };
  const host = u => u.slice(0, u.indexOf('/', 8));
  // nome do Pokémon no Showdown: espécie sem pontuação + "-" + forma junta (mr-mime → mrmime, charizard-mega-x → charizard-megax)
  const toID = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const SD_BASE = { 29: 'nidoranf', 32: 'nidoranm' };
  const SD_FIX = { 'necrozma-dusk': 'necrozma-duskmane', 'necrozma-dawn': 'necrozma-dawnwings', 'tauros-paldeacombatbreed': 'tauros-paldeacombat', 'tauros-paldeablazebreed': 'tauros-paldeablaze',
    'tauros-paldeaaquabreed': 'tauros-paldeaaqua', 'zygarde-10powerconstruct': 'zygarde-10', 'zygarde-50powerconstruct': 'zygarde', 'greninja-battlebond': 'greninja', 'maushold-familyofthree': 'maushold' };
  function profile(id){
    const r = S.byId && S.byId.get(id), sid = r ? r[2] : id, sp = (S.species && S.species[sid]) || {}, ty = r ? r[3] : ['normal'], st = r ? r[4] : [60, 60, 60, 60, 60, 60];
    const sh = sp.sh || 'upright', has = t => ty.includes(t);
    const floaty = sh === 'wings' || sh === 'bug-wings' || (has('ghost') && sh !== 'quadruped' && sh !== 'upright') || ((sh === 'ball' || sh === 'heads' || sh === 'tentacles' || sh === 'arms') && (has('psychic') || has('poison') || has('ghost') || has('flying') || has('steel') || has('electric')));
    const mode = floaty ? 'hover' : sh === 'fish' ? 'swim' : sh === 'squiggle' ? 'snake' : sh === 'blob' || sh === 'ball' ? 'blob' : sh === 'quadruped' ? 'quad' : sh === 'armor' ? 'heavy' : 'stand';
    const spd = st[5] || 60, bulk = (st[0] + st[2]) / 2;
    return { id, ty, sh, mode, ph: R() * TAU, period: Math.max(1.3, 2.9 - spd / 90) * (bulk > 100 ? 1.25 : 1), amp: { blob: .04, quad: .02, stand: .024, heavy: .012, snake: .02, swim: .02, hover: .015 }[mode],
      hopper: has('fairy') || has('normal') || has('electric') || sh === 'ball' || sh === 'blob', calm: has('rock') || has('steel') || has('ground') || sh === 'armor' };
  }
  function sdName(id){
    const r = S.byId && S.byId.get(id); if (!r) return null;
    const sid = r[2], b = S.byId.get(sid) || r, base = SD_BASE[sid] || toID(b[1]);
    if (id === sid || id <= 1025) return base;
    const a = r[7].split('-'), c = b[7].split('-'); let i = 0; while (i < a.length && i < c.length && a[i] === c[i]) i++;
    let f = a.slice(i).join(''); if (!f) return base;
    if (f === 'female') f = 'f'; f = f.replace(/mask$/, '').replace(/^(\w+)cap$/, sid === 25 ? '$1' : '$1cap');
    const n = base + '-' + f; return SD_FIX[n] || n;
  }
  function urls(id, o){
    const sd = sdName(id), dir = (o.back ? '-back' : '') + (o.shiny ? '-shiny' : ''), pa = (o.back ? 'back/' : '') + (o.shiny ? 'shiny/' : ''), out = [];
    if (id <= 649) out.push(PA + 'versions/generation-v/black-white/animated/' + pa + id + '.gif');
    if (sd) out.push(SD + 'gen5ani' + dir + '/' + sd + '.gif', SD + 'gen5' + dir + '/' + sd + '.png');
    return out;
  }
  // linhas transparentes embaixo do 1º quadro (para alinhar os pés de GIFs de tamanhos diferentes)
  function measure(im){
    try { const w = im.naturalWidth, h = im.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, w, h).data;
      for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) return h - 1 - y;
      return 0; } catch (e) { return 0; }
  }
  // v106: o Showdown não deixa medir (sem CORS). A medida vem pronta em data/sprites-base.json (scripts/sprites-base.py)
  async function below(u){
    const m = /\/sprites\/(gen5(?:ani)?(?:-back)?)(?:-shiny)?\/([^/]+)\.\w+$/.exec(u); if (!m) return 0;
    try { const t = await lazy('data/sprites-base.json'); return (t[m[1]] && t[m[1]][m[2]]) || 0; } catch (e) { return 0; }
  }
  function load1(u, cors){
    return new Promise(res => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous';
      im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
  }
  async function loadUrl(u){
    const h = host(u);
    if (!noCors.has(h)) { const im = await load1(u, true); if (im) return { im, cors: true };
      const im2 = await load1(u, false); if (!im2) return null; noCors.add(h); keep(); return { im: im2, cors: false }; }
    const im = await load1(u, false); return im ? { im, cors: false } : null;
  }
  // descobre (uma vez por sessão) qual fonte tem o GIF; cada falha vira a próxima fonte da lista
  function resolve(id, o = {}){
    const key = (o.back ? 'b' : '') + (o.shiny ? 's' : '') + id;
    if (found.has(key)) return found.get(key);
    const p = (async () => {
      for (const u of urls(id, o)){
        if (miss.has(u)) continue;
        const L = await loadUrl(u);
        if (!L) { miss.add(u); keep(); continue; }
        // still: pixel art parada (gen5 .png) — ganha a animação procedural completa, em passos de 1 pixel
        return { url: u, w: L.im.naturalWidth, h: L.im.naturalHeight, tb: L.cors ? measure(L.im) : await below(u), cors: L.cors, div: 1, still: /\.png$/.test(u) };
      }
      return null;
    })();
    found.set(key, p); return p;
  }
  // ----- encaixe em escala inteira: 1 pixel do sprite = n pixels da tela (nunca 1,3 ou 2,7), pés na mesma linha
  function fit(img){
    const E = live.get(img), nat = E && E.sized ? [E.gw, E.gh, E.tb, E.div] : img.naturalWidth ? [img.naturalWidth, img.naturalHeight, 0, 1] : null;
    if (!nat) return;
    const r = pixBox(img, nat[0], nat[1], nat[2], 1.45, nat[3]); if (!r) return; img.style.translate = `${r.ox}px ${r.oy}px`; if (E){ E.ox = r.ox; E.oy = r.oy; E.px = r.s; E.box = r.H; }
  }
  // baixa o GIF antes de mostrar o Pokémon (assim ele nunca troca do sprite parado para o animado na frente do jogador)
  function preload(id, o = {}, ms = 3500){
    if (reduced) return Promise.resolve(null);
    return Promise.race([resolve(id, o).then(g => g && g.url), new Promise(res => setTimeout(() => res(null), ms))]);
  }
  const ready = img => { const E = live.get(img); return E ? E.ready : Promise.resolve(false); };
  function attach(img, id, o = {}){
    if (!img || !id) return;
    reset(img);
    const E = { img, ...profile(id), t: R() * 9, act: null, next: 2 + R() * 4, dir: o.dir || 0, ox: 0, oy: 0, px: 1 };
    E.ready = new Promise(r => { E.done = r; });
    live.set(img, E);
    // sprite parado também fica em escala inteira (e é o que aparece com movimento reduzido)
    const still = () => { if (live.get(img) === E && !E.sized) fit(img); };
    if (img.complete && img.naturalWidth) still(); else img.addEventListener('load', still, { once: true });
    if (reduced || o.noGif) { E.done(false); return; }
    const k0 = img.getAttribute('src');
    resolve(id, { back: !!o.back, shiny: !!o.shiny }).then(g => {
      if (live.get(img) !== E || !g) return E.done(false);
      if (img.getAttribute('src') !== k0 && img.getAttribute('src') !== g.url) return E.done(false);
      E.gw = g.w; E.gh = g.h; E.tb = g.tb; E.div = g.div; E.gif = !g.still; E.sized = true;
      const apply = () => { if (live.get(img) !== E) return E.done(false); fit(img); E.done(true); };
      if (img.getAttribute('src') === g.url && img.complete) return apply();
      img.addEventListener('load', apply, { once: true });
      if (g.cors) img.crossOrigin = 'anonymous'; else img.removeAttribute('crossorigin');
      img.src = g.url;
    });
    img.style.transformOrigin = '50% 92%';
    if (o.react) setTimeout(() => act(img, o.react), o.delay || 0);
    if (!raf){ last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  function reset(img){
    if (!img) return; live.delete(img);
    img.style.translate = img.style.rotate = img.style.scale = img.style.padding = img.style.aspectRatio = img.style.objectFit = img.style.boxSizing = img.style.imageRendering = img.style.width = img.style.height = '';
  }
  // ações: duração e curva de cada uma
  const ACT = {
    prep: .32, hit: .5, win: 1.1, happy: 1.2, surprise: .45, hop: .42, look: 1.1, shake: .5, stretch: .9, spark: .4,
  };
  function act(img, type){ const E = live.get(img); if (E) E.act = { type, t: 0, d: ACT[type] || .5 }; }
  const hopY = (u, h) => -h * 4 * u * (1 - u);
  function pose(E, dt){
    E.t += dt; const t = E.t, w = TAU / E.period, b = Math.sin(t * w + E.ph), A = E.amp * (E.gif ? .45 : 1);
    let tx = 0, ty = 0, rot = 0, sx = 1 - A * .5 * b, sy = 1 + A * b;
    switch (E.mode){
      case 'hover': ty = -3.5 - 3.5 * Math.sin(t * w * .8 + E.ph); rot = Math.sin(t * w * .4) * 1.5; break;
      case 'swim': ty = Math.sin(t * w * .9) * 2; rot = Math.sin(t * w * .9 + 1) * 2.5; break;
      case 'snake': rot = Math.sin(t * 1.9 + E.ph) * 2.2; sx += Math.sin(t * 3.8) * .015; break;
      case 'quad': case 'stand': rot = Math.sin(t * .7 + E.ph) * (E.gif ? .5 : .9); break;
      case 'blob': sy += Math.sin(t * w * 2) * .01; break;
    }
    // pequenos gestos de personalidade
    if (!E.act && (E.next -= dt) <= 0){ E.next = (E.gif ? 5 : 3) + R() * 5;
      const pool = E.calm ? ['look', 'stretch'] : E.hopper ? ['hop', 'look', 'shake', 'hop'] : E.mode === 'hover' ? ['look', 'spark'] : ['look', 'shake', 'stretch'];
      if (E.ty.includes('electric')) pool.push('spark'); E.act = { type: pool[Math.floor(R() * pool.length)], t: 0 }; E.act.d = ACT[E.act.type]; }
    const a = E.act;
    if (a){ a.t += dt; const u = Math.min(1, a.t / a.d), d = E.dir || 1;
      switch (a.type){
        case 'hop': ty += hopY(u, 7); if (u > .85){ sy -= .05; sx += .04; } break;
        case 'look': rot += (u < .25 ? u / .25 : u > .75 ? (1 - u) / .25 : 1) * 3 * (a.side || (a.side = R() < .5 ? -1 : 1)); break;
        case 'shake': tx += Math.sin(u * TAU * 4) * 1.4 * (1 - u); break;
        case 'stretch': sy += Math.sin(u * Math.PI) * .06; sx -= Math.sin(u * Math.PI) * .03; break;
        case 'spark': tx += Math.sin(u * 60) * .6 * (1 - u); if (a.t < dt * 1.5) burst(E, 'electric', 5); break;
        case 'prep': { const k = Math.sin(u * Math.PI); sy -= .09 * k; sx += .07 * k; ty += 2 * k; rot -= 4 * k * d; break; }
        case 'hit': { const k = Math.exp(-u * 5) * Math.sin(u * 22); tx += 7 * d * Math.exp(-u * 4); rot += 8 * d * k; sx += .04 * k; break; }
        case 'win': { const h = u < .5 ? u * 2 : (u - .5) * 2; ty += hopY(h, 10); if (a.t < dt * 1.5) burst(E, 'star', 8); break; }
        case 'happy': { const h = (u * 3) % 1; ty += hopY(h, 6); rot += Math.sin(u * TAU * 1.5) * 4; if (a.t < dt * 1.5) burst(E, 'heart', 4); break; }
        case 'surprise': ty += hopY(u, 9); sy += u < .3 ? .08 : 0; if (a.t < dt * 1.5) burst(E, 'bang', 1); break;
      }
      if (u >= 1) E.act = null;
    }
    return { tx, ty, rot, sx, sy };
  }
  // ----- partículas do tipo, num canvas por cena
  const TYPEFX = { electric: [1, 'zap'], fire: [3, 'ember'], water: [1.2, 'bubble'], grass: [.7, 'leaf'], ice: [1.4, 'twinkle'], ghost: [1.2, 'wisp'], poison: [1, 'pbub'], psychic: [.6, 'ring'],
    fairy: [1.1, 'pink'], dragon: [.6, 'blue'], dark: [.6, 'smoke'], rock: [.5, 'dust'], ground: [.6, 'dust'], steel: [.35, 'glint'], flying: [.8, 'wind'], bug: [.4, 'leaf'] };
  function layerFor(img){
    const host = img.parentElement; if (!host) return null; let L = fxC.get(host);
    if (!L || !L.cv.isConnected){ const cv = document.createElement('canvas'); cv.className = 'pa-fx'; cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:' + (Math.max(1, parseInt(getComputedStyle(img).zIndex) || 1) + 1) + ';image-rendering:pixelated';
      host.appendChild(cv); L = { cv, ps: [] }; fxC.set(host, L); }
    return L;
  }
  function spawn(E, kind, n = 1){
    const img = E.img, L = layerFor(img); if (!L) return;
    const hr = L.cv.getBoundingClientRect(), r = img.getBoundingClientRect(); if (!r.width || !hr.width) return;
    const px = r.width / 96, x0 = r.left - hr.left, y0 = r.top - hr.top, cx = x0 + r.width / 2, w = (E.gw ? E.gw * E.px : r.width * .6), h = (E.gh ? E.gh * E.px : r.height * .6), top = y0 + r.height * .92 - h;
    for (let i = 0; i < n && L.ps.length < 70; i++){
      const p = { k: kind, x: cx + (R() - .5) * w, y: top + R() * h, vx: 0, vy: 0, t: 0, life: 1, s: Math.max(2, Math.round(px * 1.5)), ph: R() * 9 };
      switch (kind){
        case 'ember': p.y = top + h * (.2 + R() * .6); p.vy = -px * 18; p.vx = (R() - .5) * px * 6; p.life = .8 + R() * .5; break;
        case 'bubble': case 'pbub': p.y = top + h * (.5 + R() * .5); p.vy = -px * 14; p.life = 1.1 + R() * .5; break;
        case 'leaf': p.y = top; p.vy = px * 10; p.vx = px * 6 * (R() - .5); p.life = 1.6; break;
        case 'wisp': case 'smoke': p.vy = -px * 8; p.life = 1.4; break;
        case 'dust': p.y = y0 + r.height * .9; p.vx = (R() - .5) * px * 16; p.vy = -px * 6; p.life = .7; break;
        case 'wind': p.x = cx - w * .8; p.vx = px * 60; p.life = .5; break;
        case 'zap': p.life = .2; break;
        case 'star': case 'heart': p.y = top + h * .3; p.vx = (R() - .5) * px * 50; p.vy = -px * (20 + R() * 25); p.life = .9; break;
        case 'bang': p.x = cx + w * .45; p.y = top - px * 4; p.life = .6; break;
        default: p.life = .6 + R() * .5;
      }
      L.ps.push(p);
    }
  }
  function burst(E, kind, n){ spawn(E, kind, n); }
  const COL = { ember: ['#ffd34d', '#ff8a2a', '#e8402f'], bubble: ['#d8f4ff'], pbub: ['#c890f0'], leaf: ['#7cc160', '#4f9e4b'], twinkle: ['#e8fbff'], wisp: ['#a58aea'], ring: ['#ff8ac8'], pink: ['#ffc4e4'], blue: ['#9ab4ff'],
    smoke: ['#4a3f66'], dust: ['#c8b080'], glint: ['#ffffff'], wind: ['#ffffff'], zap: ['#fff36a', '#ffffff'], star: ['#ffd34d', '#ffffff'], heart: ['#ff6a9a'], bang: ['#ffffff'] };
  function drawFx(dt){
    for (const [host, L] of fxC){
      if (!L.cv.isConnected){ fxC.delete(host); continue; }
      const cv = L.cv, dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
      if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false;
      for (let i = L.ps.length - 1; i >= 0; i--){
        const p = L.ps[i]; p.t += dt; if (p.t > p.life){ L.ps.splice(i, 1); continue; }
        const u = p.t / p.life, s = p.s, cl = COL[p.k] || ['#fff'];
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'leaf') p.x += Math.sin(p.t * 5 + p.ph) * s * .6;
        if (p.k === 'star' || p.k === 'heart') p.vy += s * 40 * dt;
        const x = Math.round(p.x), y = Math.round(p.y);
        c.globalAlpha = p.k === 'wisp' || p.k === 'smoke' ? (1 - u) * .7 : u > .7 ? (1 - u) / .3 : 1;
        c.fillStyle = cl[Math.min(cl.length - 1, Math.floor(u * cl.length))];
        switch (p.k){
          case 'zap': { let zx = x, zy = y; c.fillStyle = cl[Math.floor(p.t * 30) & 1]; for (let k = 0; k < 4; k++){ c.fillRect(zx, zy, s, s); zx += (k & 1 ? -1 : 1) * s; zy += s; c.fillRect(zx, zy, s, s); zy += s; } break; }
          case 'bubble': case 'pbub': c.fillRect(x, y, s * 2, s * .5 | 0 || 1); c.fillRect(x, y + s * 1.5, s * 2, s * .5 | 0 || 1); c.fillRect(x - s * .5, y + s * .5, s * .5 | 0 || 1, s); c.fillRect(x + s * 2, y + s * .5, s * .5 | 0 || 1, s); break;
          case 'twinkle': case 'pink': case 'blue': case 'glint': case 'star': { const k = p.k === 'star' ? 1 : Math.sin(u * Math.PI); c.fillRect(x, y - s * k, s, s * (1 + 2 * k)); c.fillRect(x - s * k, y, s * (1 + 2 * k), s); break; }
          case 'heart': c.fillRect(x, y, s, s); c.fillRect(x + s * 2, y, s, s); c.fillRect(x - s * .5 | 0, y + s, s * 4, s); c.fillRect(x + s * .5 | 0, y + s * 2, s * 2, s); break;
          case 'ring': { const rr = s * (2 + u * 6); for (let a = 0; a < 10; a++) c.fillRect(x + Math.cos(a / 10 * 6.283) * rr, y + Math.sin(a / 10 * 6.283) * rr * .5, s * .6, s * .6); break; }
          case 'wind': c.fillRect(x, y, s * 6, Math.max(1, s * .4)); break;
          case 'bang': c.fillStyle = '#3f2631'; c.fillRect(x - s, y - s, s * 4, s * 7); c.fillStyle = '#ffffff'; c.fillRect(x - s + 1, y - s + 1, s * 4 - 2, s * 7 - 2); c.fillStyle = '#d6312b'; c.fillRect(x + s * .5, y, s, s * 3); c.fillRect(x + s * .5, y + s * 4, s, s); break;
          default: c.fillRect(x, y, s, s);
        }
      }
      c.globalAlpha = 1;
    }
  }
  function loop(t){
    const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t;
    for (const [img, E] of live){
      if (!img.isConnected){ live.delete(img); continue; }
      if (img.hidden || img.offsetParent === null) continue;
      const P = pose(E, dt);
      // só deslocamento, em passos de 1 pixel do sprite: girar ou esticar pixel art é o que a deixava distorcida
      const u = E.px || 1, H = E.box || img.offsetHeight || 96, snap = v => Math.round(v / u) * u;
      const br = !E.gif && E.mode !== 'hover' && Math.sin(E.t * TAU / E.period + E.ph) > .35 ? -u : 0;
      img.style.translate = `${snap(P.tx * H / 100) + (E.ox || 0)}px ${snap(P.ty * H / 100) + br + E.oy}px`;
      const op = parseFloat(getComputedStyle(img).opacity); if (op < .5 || img.classList.contains('faint')) continue;
      for (const ty of E.ty.slice(0, 2)){ const F = TYPEFX[ty]; if (F && R() < F[0] * dt * (ty === E.ty[0] ? 1 : .5)) spawn(E, F[1]); }
    }
    drawFx(dt);
    let any = live.size; for (const L of fxC.values()) any += L.ps.length;
    raf = any ? requestAnimationFrame(loop) : 0;
  }
  window.addEventListener('resize', () => { for (const img of live.keys()) fit(img); });
  return { attach, reset, act, fit, preload, ready };
})();

// ----- Lighting fora do mapa: batalha e captura recebem a mesma cor da hora do dia (e da chuva), bem mais suave
(function todFields(){
  function paint(){
    const E = World.env, mix = v => Math.round(255 - (255 - v) * .5); let t = E.tint; if (E.rain) t = t.map((v, i) => Math.round(v * [.86, .9, .95][i]));
    for (const id of ['bfield', 'sffield', 'cestage']) { const f = document.getElementById(id); if (!f) continue; let o = f.querySelector(':scope > .tod'); if (!o) { o = document.createElement('i'); o.className = 'tod'; o.setAttribute('aria-hidden', 'true'); f.appendChild(o); } o.style.background = `rgb(${t.map(mix)})`; }
  }
  paint(); setInterval(() => { World.refreshEnv(); paint(); }, 60000);
})();

