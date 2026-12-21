// ---------- música chiptune original + controle de som (v49: volume dos efeitos separado e modo economia, ver config.js)
const Music = (() => {
  const NOTE = { C:0, 'C#':1, D:2, 'D#':3, E:4, F:5, 'F#':6, G:7, 'G#':8, A:9, 'A#':10, B:11 };
  const freq = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };
  // bars: 16 steps; token = note, "-" sustain, "." rest
  const bars = str => str.trim().split('|').flatMap(b => b.trim().split(/\s+/));
  const pulse = (roots, pat) => roots.flatMap(r => pat.map(p => p === '.' ? '.' : p === '-' ? '-' : (p === 'r' ? r + '2' : r + '3')));
  const TRACKS = {
    hub: { name:'Menu', bpm:112, lead:'square', vol:.55,
      lead_: bars(`E5 . G5 . C6 - - . B5 . G5 . E5 - - . | C5 . E5 . A5 - - . G5 . E5 . C5 - - . | F5 . A5 . C6 - - . A5 . F5 . A5 - G5 . | D5 - G5 - B5 - - . A5 . G5 . D5 - - .`),
      bass: pulse(['C','A','F','G'], 'r - . . o - . . r - . . o - . .'.split(' ')), drums:'k...h...k...h...' },
    town: { name:'Vila Aurora', bpm:120, lead:'square', vol:.5,
      lead_: bars(`C5 . E5 . G5 . E5 . F5 . A5 . G5 - - . | E5 . G5 . C6 . G5 . A5 . F5 . D5 - - . | C5 . E5 . G5 . C6 . B5 . A5 . G5 - E5 . | F5 . E5 . D5 . G4 . C5 - - - . . . .`),
      bass: pulse(['C','A','F','G'], 'r . o . r . o . r . o . r . o .'.split(' ')), drums:'k...h.h.k...h.h.' },
    dex: { name:'Pokédex', bpm:96, lead:'triangle', vol:.75,
      lead_: bars(`A4 . C5 . F5 . C5 . A4 . C5 . F5 . A5 . | A4 . D5 . F5 . D5 . A4 . D5 . F5 . A5 . | A#4 . D5 . F5 . D5 . A#4 . D5 . F5 . A#5 . | C5 . E5 . G5 . E5 . C5 . E5 . G5 . C6 .`),
      bass: pulse(['F','D','A#','C'], 'r - - - . . . . o - - - . . . .'.split(' ')), drums:'k.......k.......' },
    quiz: { name:'Quem é esse Pokémon?', bpm:132, lead:'square', vol:.5,
      lead_: bars(`G5 . D5 . B4 . D5 . G5 . A5 . B5 - - . | E5 . B4 . G4 . B4 . E5 . F#5 . G5 - - . | C5 . E5 . G5 . E5 . C6 - B5 . A5 - G5 . | D5 - F#5 - A5 - D6 - C6 - A5 - F#5 - D5 -`),
      bass: pulse(['G','E','C','D'], 'r . o . r . o . r . o . r . o .'.split(' ')), drums:'k.h.s.h.k.h.s.hh' },
    battle: { name:'Batalha', bpm:156, lead:'square', vol:.5,
      lead_: bars(`A4 . C5 . E5 . A5 - G5 . E5 . C5 . D5 E5 | F5 - - . E5 . C5 . A4 . C5 . F5 . E5 C5 | D5 - - . B4 . G4 . B4 . D5 . G5 - F5 D5 | E5 - - - G#5 - - - B5 - - - G#5 . E5 .`)
        .concat(bars(`A5 . E5 . C5 . E5 . A5 . B5 . C6 - B5 A5 | F5 . C5 . A4 . C5 . F5 . G5 . A5 - G5 F5 | G5 . D5 . B4 . D5 . G5 . A5 . B5 - A5 G5 | E5 . G#5 . B5 . E6 - D6 - B5 - G#5 - E5 -`)),
      bass: pulse(['A','F','G','E','A','F','G','E'], 'r o r o r o r o r o r o r o r o'.split(' ')), drums:'k.h.s.h.k.k.s.hh' },
    safari: { name:'Captura', bpm:124, lead:'square', vol:.5,
      lead_: bars(`D5 . F#5 . A5 . F#5 . D5 . E5 . F#5 - - . | G5 . B5 . D6 . B5 . G5 . A5 . B5 - - . | A5 . F#5 . D5 . F#5 . E5 . C#5 . A4 - - . | B4 . D5 . F#5 . A5 . G5 - F#5 - E5 - D5 -`),
      bass: pulse(['D','G','A','D'], 'r . o . r . o . r . o . r . o .'.split(' ')), drums:'k...h.h.k...h.h.' },
    fuga: { name:'Safari fujão', bpm:168, lead:'square', vol:.5,
      lead_: bars(`E5 . E5 . G5 . A5 - E5 . D5 . C5 - D5 . | E5 . E5 . G5 . A5 - C6 . B5 . A5 - G5 . | F5 . F5 . A5 . C6 - A5 . G5 . F5 - E5 . | D5 . E5 . F5 . G5 - B5 - - . G#5 - - .`),
      bass: pulse(['A','A','F','E'], 'r o r o r o r o r o r o r o r o'.split(' ')), drums:'k.h.s.h.k.h.s.hh' },
    pc: { name:'PC', bpm:88, lead:'triangle', vol:.75,
      lead_: bars(`C5 . E5 . G5 . E5 . C5 . E5 . G5 . B5 . | A4 . C5 . E5 . C5 . A4 . C5 . E5 . G5 . | F4 . A4 . C5 . A4 . F4 . A4 . C5 . E5 . | G4 . B4 . D5 . B4 . G4 . B4 . D5 - - .`),
      bass: pulse(['C','A','F','G'], 'r - - - . . . . o - - - . . . .'.split(' ')), drums:'k.......h.......' }
  };
  let ctx = null, master = null, sfx = null, timer = 0, cur = null, step = 0, nextT = 0, noise = null;
  const st = { vol: +(store.get('snd-vol') ?? 45), fx: +(store.get('snd-fx') ?? 60), muted: store.get('snd-mute') === '1', want: 'hub' };
  const level = () => st.muted ? 0 : st.vol / 100;
  const fxLevel = () => st.muted ? 0 : st.fx / 100;
  const saver = () => typeof Cfg !== 'undefined' && Cfg.get('saver');
  function init(){
    if (ctx) return true;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = level() * .35; master.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = fxLevel(); sfx.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * .5, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function tone(type, f, t, dur, v, dest){
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setValueAtTime(v, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .02);
  }
  function drum(kind, t){
    if (kind === 'k'){ const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g).connect(master); o.start(t); o.stop(t + .16); return; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise;
    f.type = kind === 'h' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'h' ? 7000 : 1800;
    const len = kind === 'h' ? .04 : .12; g.gain.setValueAtTime(kind === 'h' ? .25 : .5, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + len + .01);
  }
  function holdLen(seq, i){ let n = 1; while (seq[(i + n) % seq.length] === '-' && n < 16) n++; return n; }
  function tick(){
    const T = TRACKS[cur]; if (!T) return;
    const sp = 60 / T.bpm / 4;
    while (nextT < ctx.currentTime + .15){
      const L = T.lead_, B = T.bass, i = step;
      const ln = L[i % L.length]; if (ln && ln !== '.' && ln !== '-') tone(T.lead, freq(ln), nextT, holdLen(L, i % L.length) * sp * .95, .16 * T.vol, master);
      const bn = B[i % B.length]; if (bn && bn !== '.' && bn !== '-') tone('triangle', freq(bn), nextT, holdLen(B, i % B.length) * sp * .9, .32, master);
      const dk = T.drums[i % 16]; if (dk !== '.') drum(dk, nextT);
      nextT += sp; step++;
    }
  }
  function play(name){
    st.want = name;
    if (!ctx || ctx.state !== 'running' || st.muted || saver()) { stop(); draw(); return; }
    if (cur === name && timer) return;
    stop(); cur = name; step = 0; nextT = ctx.currentTime + .08;
    timer = setInterval(tick, 30); tick(); draw();
  }
  function stop(){ clearInterval(timer); timer = 0; cur = null; }
  function apply(){
    store.set('snd-vol', st.vol); store.set('snd-fx', st.fx); store.set('snd-mute', st.muted ? '1' : '0');
    if (master) master.gain.setTargetAtTime(level() * .35, ctx.currentTime, .05);
    if (sfx) sfx.gain.setTargetAtTime(fxLevel(), ctx.currentTime, .05);
    if (st.muted) stop(); else play(st.want);
    draw();
  }
  function unlock(){
    if (!init()) return;
    const go = () => { if (!st.muted) play(st.want); draw(); };
    if (ctx.state === 'suspended') ctx.resume().then(go).catch(() => {}); else go();
  }
  addEventListener('pointerdown', unlock, { capture: true });
  addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });

  // UI
  const box = document.createElement('div'); box.className = 'sndbox';
  box.innerHTML = `<div class="sndpanel" id="sndpanel" hidden>
      <div class="sndtitle">SOM</div>
      <div class="sndnow" id="sndnow"></div>
      <label class="sndrow" for="sndvol"><span>Música</span><span class="num" id="sndpct"></span></label>
      <input type="range" id="sndvol" min="0" max="100" step="5" aria-label="Volume da música">
      <label class="sndrow" for="sndfx"><span>Efeitos</span><span class="num" id="sndfxp"></span></label>
      <input type="range" id="sndfx" min="0" max="100" step="5" aria-label="Volume dos efeitos sonoros">
      <button class="btn" id="sndmute"></button>
      <button class="btn sndcfg" id="sndcfg" type="button">Configurações</button>
    </div>
    <button class="sndbtn" id="sndbtn" aria-label="Controle de som" aria-expanded="false"></button>`;
  document.body.appendChild(box);
  const $p = box.querySelector('#sndpanel');
  function draw(){
    const on = !st.muted && st.vol > 0;
    box.querySelector('#sndbtn').innerHTML = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor"/>${on ? '<path d="M11 5h1v6h-1zM13 3h1v10h-1z" fill="currentColor"/>' : '<path d="M11 5l1-1 1 1 1-1 1 1-1 1 1 1-1 1-1-1-1 1-1-1 1-1z" fill="currentColor"/>'}</svg>`;
    box.querySelector('#sndvol').value = st.vol;
    box.querySelector('#sndpct').textContent = st.vol + '%';
    box.querySelector('#sndfx').value = st.fx;
    box.querySelector('#sndfxp').textContent = st.fx + '%';
    box.querySelector('#sndmute').textContent = st.muted ? 'Ligar som' : 'Desligar som';
    const T = TRACKS[st.want];
    box.querySelector('#sndnow').textContent = st.muted ? 'Som desligado' : saver() ? 'Modo economia: música pausada' : !ctx || ctx.state !== 'running' ? 'Clique em qualquer lugar para tocar' : `Tocando: ${T ? T.name : ''}`;
  }
  box.querySelector('#sndbtn').addEventListener('click', () => { $p.hidden = !$p.hidden; box.querySelector('#sndbtn').setAttribute('aria-expanded', !$p.hidden); draw(); });
  box.querySelector('#sndvol').addEventListener('input', e => { st.vol = +e.target.value; if (st.vol > 0 && st.muted) st.muted = false; apply(); });
  box.querySelector('#sndfx').addEventListener('input', e => { st.fx = +e.target.value; apply(); });
  box.querySelector('#sndfx').addEventListener('change', () => blip(880, .08));
  box.querySelector('#sndmute').addEventListener('click', () => { st.muted = !st.muted; apply(); });
  box.querySelector('#sndcfg').addEventListener('click', () => { $p.hidden = true; box.querySelector('#sndbtn').setAttribute('aria-expanded', 'false'); CfgUI.open(); });
  document.addEventListener('pointerdown', e => { if (!$p.hidden && !box.contains(e.target)) { $p.hidden = true; box.querySelector('#sndbtn').setAttribute('aria-expanded', 'false'); } });
  draw();
  function blip(f = 660, d = .06){ if (!ctx || st.muted) return; const t = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(sfx); o.start(t); o.stop(t + d + .01); }
  const FX = {
    throw: [['square', 'A5', .05], ['square', 'E6', .07]], pop: [['triangle', 'C6', .05], ['triangle', 'G6', .08]],
    drop: [['square', 'C4', .05]], wobble: [['square', 'A3', .05], ['square', 'E3', .06]], click: [['square', 'C7', .03], ['square', 'G6', .05]],
    catch: [['square', 'C6', .09], ['square', 'E6', .09], ['square', 'G6', .09], ['square', 'C7', .25]],
    escape: [['square', 'G5', .08], ['square', 'E5', .08], ['square', 'C5', .16]], shiny: [['triangle', 'E7', .05], ['triangle', 'B6', .05], ['triangle', 'E7', .05], ['triangle', 'G#7', .12]],
    heart: [['triangle', 'E6', .07], ['triangle', 'G#6', .12]], pc: [['square', 'C5', .06], ['square', 'G5', .06], ['square', 'C6', .12]], nope: [['square', 'C3', .12]],
    item: [['square', 'G5', .06], ['square', 'C6', .06], ['square', 'E6', .06], ['square', 'G6', .06], ['square', 'C7', .22]]
  };
  function fx(kind){
    if (typeof Cfg !== 'undefined') Cfg.buzz(kind);
    if (!ctx || st.muted || ctx.state !== 'running') return;
    if (kind === 'rustle'){ const t = ctx.currentTime; for (let k = 0; k < 3; k++){ const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 2600 + k * 500; const t0 = t + k * .09; g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(.18, t0 + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + .12); s.connect(f).connect(g).connect(sfx); s.start(t0); s.stop(t0 + .13); } return; }
    let t = ctx.currentTime; for (const [type, n, d] of (FX[kind] || [])){ tone(type, freq(n), t, d, .12, sfx); t += d * .9; }
  }
  // usado pela janela de configurações
  function set(o){ if ('vol' in o) { st.vol = o.vol; if (st.vol > 0 && st.muted && !('muted' in o)) st.muted = false; } if ('fx' in o) st.fx = o.fx; if ('muted' in o) st.muted = o.muted; apply(); }
  const get = () => ({ vol: st.vol, fx: st.fx, muted: st.muted });
  if (typeof Cfg !== 'undefined') Cfg.on(() => { if (st.muted || saver()) stop(); else play(st.want); draw(); });
  // v77: o vídeo de abertura de batalha pausa a música; a próxima tela volta a tocar a dela
  return { play, blip, fx, set, get, stop(){ stop(); } };
})();

