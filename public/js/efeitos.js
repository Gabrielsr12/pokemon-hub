// ---------- battle effects
const FX = (() => {
  // v86: o palco pode ser outro (o replay do duelo usa os mesmos efeitos): FX.stage(campo, canvas, velocidade); sem nada, volta à batalha
  let field = $('#bfield'), cv = $('#bfx'), ctx = cv.getContext('2d'), spdF = null;
  function stage(f, c, s){ field = f || $('#bfield'); cv = c || $('#bfx'); ctx = cv.getContext('2d'); spdF = s || null; parts = []; W = 0; }
  let parts = [], raf = 0, W = 0, H = 0;
  const spd = () => spdF ? spdF() : +$('#bspeed').value || 1;
  function size(){ const r = field.getBoundingClientRect(); const dpr = devicePixelRatio || 1; W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function center(el){ const f = field.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - f.left + r.width / 2, y: r.top - f.top + r.height / 2, s: Math.max(30, r.height) }; }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const PAL = {
    fire:['#ffdf6b','#ff8a2a','#e23b1b'], water:['#bfe6ff','#4aa3ff','#1d5fd1'], grass:['#b9f07a','#5cc44a','#2f8a2f'], electric:['#ffffff','#fff36b','#ffc400'],
    ice:['#ffffff','#bff4ff','#6fd3f0'], fighting:['#fff2d6','#f08a4b','#b8321f'], poison:['#f0b6ff','#b34fd6','#6d1f8c'], ground:['#f2d48a','#c79a45','#7a5626'],
    flying:['#eef3ff','#7f9cf0','#4a64c8'], psychic:['#ffd1e6','#ff5fa2','#c2266b'], bug:['#e9ff9a','#a8c628','#5d7a12'], rock:['#e3d2a0','#a88d4a','#6b5628'],
    ghost:['#d9c8ff','#7a5cc4','#2e1f5c'], dragon:['#c9b8ff','#7b4dff','#3a1fa8'], dark:['#9a8a7a','#4a3b30','#1a1410'], steel:['#ffffff','#cfd6e6','#8a93ad'],
    fairy:['#ffffff','#ffc2dd','#f27db0'], normal:['#ffffff','#f1efe2','#bdb89a']
  };
  const SHAPE = { fire:'flame', water:'drop', grass:'leaf', electric:'spark', ice:'shard', fighting:'star', poison:'bubble', ground:'rock', flying:'feather',
    psychic:'ring', bug:'dot', rock:'rock', ghost:'orb', dragon:'flame', dark:'crescent', steel:'shard', fairy:'sparkle', normal:'star' };

  function drawShape(p, a){
    const c = p.col; ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
    const s = p.size;
    switch (p.shape){
      case 'flame': case 'orb': { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, p.pal[0]); g.addColorStop(.45, p.pal[1]); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); break; }
      case 'drop': ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .8, s * .3, 0, s * .7); ctx.quadraticCurveTo(-s * .8, s * .3, 0, -s); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(-s * .2, 0, s * .18, 0, 7); ctx.fill(); break;
      case 'leaf': ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, s, s * .42, 0, 0, 7); ctx.fill(); ctx.strokeStyle = p.pal[2]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.stroke(); break;
      case 'shard': ctx.fillStyle = c; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .45, 0); ctx.lineTo(0, s); ctx.lineTo(-s * .45, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
      case 'star': case 'sparkle': { const n = p.shape === 'sparkle' ? 4 : 5, inner = p.shape === 'sparkle' ? .25 : .45; ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < n * 2; i++){ const r = i % 2 ? s * inner : s, t = i * Math.PI / n; ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.closePath(); ctx.fill(); break; }
      case 'bubble': ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.fillStyle = p.pal[0] + '55'; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); ctx.stroke(); break;
      case 'rock': ctx.fillStyle = c; ctx.strokeStyle = p.pal[2]; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 7; i++){ const t = i / 7 * 6.283, r = s * (.7 + ((i * 37) % 10) / 30); ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); break;
      case 'feather': ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * .5, s, 0); ctx.stroke(); break;
      case 'ring': ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.stroke(); break;
      case 'dot': ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, s * .45, 0, 7); ctx.fill(); break;
      case 'crescent': ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, s, -1.1, 1.1); ctx.stroke(); break;
      case 'spark': ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke(); break;
      case 'slashline': ctx.strokeStyle = c; ctx.lineWidth = p.w || 4; ctx.lineCap = 'round'; ctx.shadowColor = p.pal[1]; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(-s, -s * .1); ctx.quadraticCurveTo(0, s * .25, s, -s * .1); ctx.stroke(); break;
      case 'shock': ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.stroke(); break;
      case 'jaw': ctx.fillStyle = '#fff'; ctx.strokeStyle = p.pal[2]; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++){ ctx.beginPath(); ctx.moveTo(i * s * .35 - s * .15, 0); ctx.lineTo(i * s * .35, s * .5 * (p.flip || 1)); ctx.lineTo(i * s * .35 + s * .15, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); } break;
    }
    ctx.restore();
  }
  function loop(){
    ctx.clearRect(0, 0, W, H);
    const now = performance.now();
    parts = parts.filter(p => {
      const t = (now - p.t0) / p.life; if (t < 0) return true; if (t >= 1) return false;
      if (p.update) p.update(p, t); else { p.x += p.vx; p.y += p.vy; p.vy += p.g || 0; p.rot = (p.rot || 0) + (p.vr || 0); }
      if (p.draw) p.draw(p, t); else drawShape(p, p.fade === false ? 1 : 1 - t * t);
      return true;
    });
    raf = parts.length ? requestAnimationFrame(loop) : 0;
    if (!raf) ctx.clearRect(0, 0, W, H);
  }
  const add = p => { p.t0 = performance.now() + (p.delay || 0) / spd(); p.life /= spd(); parts.push(p); if (!raf) raf = requestAnimationFrame(loop); };
  const wait = ms => new Promise(r => setTimeout(r, ms / spd()));

  function kindOf(m){
    const n = m.n.toLowerCase();
    if (/beam|ray|cannon|blast|pulse|hyper voice|flamethrower|surf|hydro|thunderbolt|discharge|solar/.test(n) && m.c === 'special') return 'beam';
    if (/bite|fang|crunch|jaw/.test(n)) return 'bite';
    if (/slash|claw|cut|scissor|blade|razor|cross chop|fury|scratch|night slash|sacred sword/.test(n)) return 'slash';
    if (m.t === 'ground' || /quake|bulldoze|magnitude|dig|stomp/.test(n)) return 'ground';
    if (m.t === 'rock' || /meteor|hail|blizzard|rain|avalanche|icicle crash/.test(n)) return 'rain';
    if ((m.t === 'psychic' || m.t === 'fairy' || m.t === 'ghost') && m.c === 'special') return 'aura';
    if (m.t === 'electric' && /thunder|volt|bolt|spark|shock|zap/.test(n)) return 'bolt';
    return m.c === 'special' ? 'projectile' : 'impact';
  }
  function bolt(a, b, pal, life, delay){
    add({ life, delay, x: 0, y: 0, update(){}, draw(p, t){
      ctx.save(); ctx.globalAlpha = 1 - t; ctx.strokeStyle = pal[1]; ctx.shadowColor = pal[2]; ctx.shadowBlur = 16; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); const n = 9; for (let i = 1; i < n; i++){ const k = i / n; ctx.lineTo(a.x + (b.x - a.x) * k + rnd(-18, 18), a.y + (b.y - a.y) * k + rnd(-18, 18)); } ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore(); } });
  }

  async function move(m, fromEl, toEl){
    if (!W) size();
    const a = center(fromEl), b = center(toEl), pal = PAL[m.t] || PAL.normal, shape = SHAPE[m.t] || 'star', k = kindOf(m);
    const col = () => pal[Math.floor(Math.random() * 3)];
    const base = { pal, shape };
    if (k === 'projectile'){
      for (let i = 0; i < 26; i++){ const dur = 560;
        add({ ...base, col: col(), size: rnd(6, 13), life: dur, delay: i * 18, x: a.x, y: a.y, rot: rnd(0, 6), vr: rnd(-.2, .2),
          update(p, t){ const e = t * t * (3 - 2 * t); p.x = a.x + (b.x - a.x) * e + Math.sin(t * 9 + i) * 10; p.y = a.y + (b.y - a.y) * e - Math.sin(t * Math.PI) * 40 + Math.cos(t * 7 + i) * 8; p.rot += p.vr; } }); }
      await wait(620); burst(b, pal, shape, 18);
    } else if (k === 'beam'){
      add({ life: 760, x: 0, y: 0, update(){}, draw(p, t){
        const grow = Math.min(1, t * 3), fade = t > .75 ? 1 - (t - .75) / .25 : 1, ex = a.x + (b.x - a.x) * grow, ey = a.y + (b.y - a.y) * grow;
        ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
        for (const [w, c] of [[22, pal[2]], [13, pal[1]], [5, pal[0]]]){ ctx.strokeStyle = c; ctx.lineWidth = w * (0.85 + Math.sin(t * 40) * .15); ctx.shadowColor = pal[1]; ctx.shadowBlur = 18; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, ey); ctx.stroke(); }
        ctx.restore(); } });
      for (let i = 0; i < 20; i++) add({ ...base, col: col(), size: rnd(5, 10), life: 500, delay: 150 + i * 22, x: a.x, y: a.y,
        update(p, t){ p.x = a.x + (b.x - a.x) * t + rnd(-6, 6); p.y = a.y + (b.y - a.y) * t + rnd(-6, 6); } });
      await wait(420); burst(b, pal, shape, 22); await wait(250);
    } else if (k === 'bolt'){
      const sky = { x: b.x + rnd(-20, 20), y: -10 };
      bolt(sky, b, pal, 420, 0); bolt(a, b, pal, 420, 120); bolt(sky, b, pal, 360, 260);
      await wait(380); burst(b, pal, 'spark', 22); flash(pal[0], .5);
    } else if (k === 'impact'){
      await wait(80); burst(b, pal, shape, 16);
      add({ pal, shape: 'shock', col: pal[1], size: 10, life: 420, x: b.x, y: b.y, update(p, t){ p.size = 10 + t * b.s * .7; } });
      add({ pal, shape: 'star', col: '#fff', size: b.s * .28, life: 260, x: b.x + rnd(-10, 10), y: b.y + rnd(-10, 10), vr: .1, vx: 0, vy: 0 });
    } else if (k === 'slash'){
      for (let i = 0; i < 3; i++) add({ pal, shape: 'slashline', col: i === 1 ? '#fff' : pal[1], size: b.s * .55, w: 5, life: 320, delay: i * 90, x: b.x + (i - 1) * 14, y: b.y + (i - 1) * 14, rot: -.7 + i * .05,
        update(p, t){ p.size = b.s * .55 * Math.min(1, t * 3); } });
      await wait(250); burst(b, pal, shape, 10);
    } else if (k === 'bite'){
      add({ pal, shape: 'jaw', col: '#fff', size: b.s * .5, life: 420, x: b.x, y: b.y, update(p, t){ p.y = b.y - b.s * .35 * (1 - Math.min(1, t * 2.2)); } });
      add({ pal, shape: 'jaw', col: '#fff', flip: -1, size: b.s * .5, life: 420, x: b.x, y: b.y, update(p, t){ p.y = b.y + b.s * .35 * (1 - Math.min(1, t * 2.2)); } });
      await wait(240); burst(b, pal, shape, 12);
    } else if (k === 'rain'){
      for (let i = 0; i < 14; i++){ const tx = b.x + rnd(-b.s * .6, b.s * .6);
        add({ ...base, shape: m.t === 'ice' ? 'shard' : (m.t === 'rock' ? 'rock' : shape), col: col(), size: rnd(8, 16), life: 520, delay: i * 45, x: tx, y: -20, vr: rnd(-.1, .1),
          update(p, t){ p.y = -20 + (b.y + 10) * Math.min(1, t * 1.3); p.rot += p.vr; } }); }
      await wait(560); burst(b, pal, shape, 14); shake(7);
    } else if (k === 'ground'){
      shake(12, 520);
      for (let i = 0; i < 16; i++){ const x0 = b.x + rnd(-b.s * .8, b.s * .8), y0 = b.y + b.s * .55;
        add({ ...base, shape: 'rock', col: col(), size: rnd(6, 13), life: 650, delay: i * 25, x: x0, y: y0, vx: rnd(-1.5, 1.5), vy: rnd(-7, -4), g: .35, vr: rnd(-.2, .2) }); }
      await wait(500);
    } else { // aura
      for (let i = 0; i < 5; i++) add({ pal, shape: 'ring', col: pal[i % 3], size: 6, life: 600, delay: i * 110, x: b.x, y: b.y, update(p, t){ p.size = 6 + t * b.s * .9; } });
      for (let i = 0; i < 14; i++){ const ang = rnd(0, 6.28);
        add({ ...base, shape: m.t === 'ghost' ? 'orb' : 'sparkle', col: col(), size: rnd(5, 10), life: 700, delay: i * 30, x: b.x, y: b.y,
          update(p, t){ const r = b.s * .8 * (1 - t); p.x = b.x + Math.cos(ang + t * 4) * r; p.y = b.y + Math.sin(ang + t * 4) * r; } }); }
      await wait(650);
    }
    await wait(120);
  }
  function burst(at, pal, shape, n){
    for (let i = 0; i < n; i++){ const ang = rnd(0, 6.28), v = rnd(2, 6);
      add({ pal, shape, col: pal[Math.floor(Math.random() * 3)], size: rnd(5, 11), life: rnd(380, 600), x: at.x, y: at.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, g: .08, vr: rnd(-.2, .2), rot: rnd(0, 6) }); }
  }
  function shake(px = 8, ms = 380){ field.animate([0, 1, 2, 3, 4, 5, 6].map(i => ({ transform: i === 6 ? 'none' : `translate(${(i % 2 ? -1 : 1) * px * (1 - i / 6)}px, ${(i % 3 - 1) * px * .4}px)` })), { duration: ms / spd() }); }
  function flash(color = '#fff', strength = .8){ const d = document.createElement('div'); d.className = 'fxflash'; d.style.background = color; field.appendChild(d);
    d.animate([{ opacity: strength }, { opacity: 0 }], { duration: 380 / spd(), easing: 'ease-out' }).finished.then(() => d.remove()); }

  async function intro(who = {}){
    const o = document.createElement('div'); o.className = 'intro';
    o.innerHTML = `<div class="ibar top"><span>${esc(who.cpuName || 'CPU')}</span>${who.cpu || ''}</div><div class="ibar bot">${who.you || ''}<span>${esc(who.youName || 'VOCÊ')}</span></div><div class="ivs">VS</div>`;
    field.appendChild(o);
    const d = 1 / spd();
    o.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 * d, fill: 'forwards' });
    o.querySelector('.top').animate([{ transform: 'translateX(110%) skewX(-18deg)' }, { transform: 'translateX(0) skewX(-18deg)' }], { duration: 420 * d, easing: 'cubic-bezier(.2,.9,.2,1.1)', fill: 'forwards' });
    o.querySelector('.bot').animate([{ transform: 'translateX(-110%) skewX(-18deg)' }, { transform: 'translateX(0) skewX(-18deg)' }], { duration: 420 * d, easing: 'cubic-bezier(.2,.9,.2,1.1)', fill: 'forwards' });
    await wait(380);
    o.querySelector('.ivs').animate([{ transform: 'translate(-50%,-50%) scale(4) rotate(-20deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1 }], { duration: 300 * d, easing: 'cubic-bezier(.3,1.6,.5,1)', fill: 'forwards' });
    await wait(260); flash('#fff', .9); shake(10);
    await wait(1000);
    await o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 * d, fill: 'forwards' }).finished;
    o.remove();
  }
  async function throwBall(side, img){
    const f = field.getBoundingClientRect(), r = img.getBoundingClientRect();
    const tx = r.left - f.left + r.width / 2, ty = r.top - f.top + r.height * .6;
    const sx = side === 'you' ? -30 : f.width + 30, sy = side === 'you' ? f.height * .9 : f.height * .1;
    const ball = document.createElement('div'); ball.className = 'ball fxball'; ball.innerHTML = SPR.ballImg('poke'); field.appendChild(ball);
    const kf = []; for (let i = 0; i <= 10; i++){ const t = i / 10; kf.push({ transform: `translate(${sx + (tx - sx) * t - 11}px, ${sy + (ty - sy) * t - Math.sin(t * Math.PI) * f.height * .35 - 11}px) rotate(${t * 720}deg)` }); }
    img.style.opacity = '0';
    await ball.animate(kf, { duration: 620 / spd(), easing: 'linear', fill: 'forwards' }).finished;
    ball.remove();
    const pal = ['#ffffff', '#fff3b0', '#ffd34d'];
    burst({ x: tx, y: ty }, pal, 'sparkle', 16);
    add({ pal, shape: 'ring', col: '#fff', size: 4, life: 380, x: tx, y: ty, update(p, t){ p.size = 4 + t * 70; } });
    img.style.opacity = '';
    const flip = img.dataset.flip ? ' scaleX(-1)' : '';
    await img.animate([{ transform: 'scale(0.1)' + flip, filter: 'brightness(8)' }, { transform: 'scale(1.1)' + flip, filter: 'brightness(3)', offset: .6 }, { transform: 'scale(1)' + flip, filter: 'brightness(1)' }], { duration: 480 / spd(), easing: 'ease-out' }).finished;
  }
  async function recall(img){
    const flip = img.dataset.flip ? ' scaleX(-1)' : '';
    await img.animate([{ transform: 'scale(1)' + flip, filter: 'brightness(1)' }, { transform: 'scale(0.1)' + flip, filter: 'brightness(8) sepia(1) hue-rotate(-40deg) saturate(6)', opacity: 0 }], { duration: 420 / spd(), easing: 'ease-in', fill: 'forwards' }).finished;
  }
  addEventListener('resize', () => { W = 0; });
  return { stage, move, shake, flash, intro, throwBall, recall, size };
})();

