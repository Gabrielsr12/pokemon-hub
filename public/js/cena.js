// ---------- motor de cenas (cutscenes): roteiro em JSON (data/cenas/<nome>.json) animado com GSAP (vendor/gsap.min.js, carregado só quando uma cena toca).
// Passos do roteiro (um objeto por passo, na ordem):
//   { "bg": "assets/...jpg" }                                   fundo (esmaece)
//   { "title": "Vila Aurora", "sub": "..." }                     letreiro grande no meio
//   { "actor": "id", "kind": "player|npc|pokemon|trainer", "trainer": "nome no TRAINER_PNG" (v59), "npc": 3, "row": 0-3 (frente, esquerda, direita, costas), "pokemon": 25, "x": 30, "from": "left|right|fade|up" }   entra em cena (x = % da largura)
//   { "move": "id", "x": 60, "t": 0.8 }   anda   ·   { "hop": "id" } pulinho   ·   { "emote": "id", "icon": "!" } balão
//   { "say": "texto com {nick}", "who": "Nome", "focus": "id" }  fala (espera o toque); a velocidade segue Configurações
//   { "wait": 0.5 }   ·   { "flash": "#fff" }   ·   { "leave": "id", "to": "left|right|fade" }
// Pular cena: botão no canto, Esc. Avançar: toque, Enter ou Espaço.
const Cena = (() => {
  let gsapP = null, cur = null;
  const NPC_SHEET = 'assets/tuxemon/moradores.png';
  function loadGsap(){
    if (window.gsap) return Promise.resolve(window.gsap);
    return gsapP || (gsapP = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'vendor/gsap.min.js'; s.async = true;
      s.onload = () => ok(window.gsap); s.onerror = () => { gsapP = null; no(new Error('gsap')); };
      document.head.appendChild(s);
    }));
  }
  const nick = () => (typeof Rank !== 'undefined' && Rank.me && Rank.me.nickname) || 'treinador';
  const fill = t => String(t || '').replace(/\{nick\}/g, nick());
  const calm = () => typeof Cfg !== 'undefined' && Cfg.calm();
  const speed = () => (typeof Cfg !== 'undefined' && +Cfg.get('spd')) || 1;
  const pkSrc = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;
  const pkAlt = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

  function actorHtml(st){
    if (st.kind === 'pokemon') return `<img class="cn-pk" src="${pkSrc(st.pokemon)}" alt="" draggable="false" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='${pkAlt(st.pokemon)}'}">`;
    if (st.kind === 'trainer') { const src = (window.TRAINER_PNG || {})[st.trainer] || `https://play.pokemonshowdown.com/sprites/trainers/${st.trainer}.png`; return `<img class="cn-tr" src="${src}" alt="" draggable="false">`; }
    if (st.kind === 'npc') return `<span class="cn-npc" style="--n:${+st.npc || 0};--r:${+st.row || 0}"></span>`;
    const a = typeof Rank !== 'undefined' && Rank.me ? Rank.me.avatar : 0;
    // v64: personagens 32x32 (assets/personagens). "char": número 1-12 (NPC 01 a 10, 11 = Comandante, 12 = Imperatriz Astra, v78), "rival" ou "prof"; "row": 0 frente, 1 esquerda, 2 direita, 3 costas
    if (st.kind === 'char') return charHtml(st.char === 'rival' ? rivalChar() : st.char === 'prof' ? 7 : (+st.char || 1) - 1, +st.row || 0);
    if (st.kind === 'player' && typeof isPhotoAv === 'function' && isPhotoAv(a)) return charHtml(a - 3001, st.row != null ? +st.row : 2);
    // foto de perfil ou treinador: usa o próprio; avatar de Pokémon: o jogador aparece como um treinador do Tuxemon
    let h = ''; try { h = a && (isPhotoAv(a) || isTrainerAv(a)) ? avatarBody(a, 'cn-av') : ''; } catch (e) {}
    return h || `<span class="cn-npc" style="--n:0;--r:2"></span>`;
  }
  // um personagem 32x32 em escala inteira (4x no PC, 3x no celular; ver .cn-ch em css/cena.css). De frente usa o retrato parado (frente32.png).
  // v78: a Imperatriz (índice 11) tem folha própria, imperatriz32.png, com o retrato de frente na linha 4.
  const charHtml = (k, r) => k === 11 ? `<span class="cn-ch imp" style="--k:0;--r:${r || 4}"></span>` : `<span class="cn-ch${r ? '' : ' fr'}" style="--k:${k};--r:${r}"></span>`;
  function build(){
    const el = document.createElement('div'); el.className = 'cena'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Cena');
    el.innerHTML = `<div class="cn-bg"></div><div class="cn-bg cn-bg2"></div><div class="cn-stage"></div>
      <div class="cn-title" hidden><b></b><small></small></div>
      <div class="cn-flash"></div>
      <button class="cn-skip" type="button">Pular cena <span aria-hidden="true">&#9654;&#9654;</span></button>
      <div class="cn-box" hidden aria-live="polite"><span class="cn-who"></span><p class="cn-txt"></p><i class="cn-more" aria-hidden="true">&#9660;</i></div>`;
    document.body.appendChild(el);
    return el;
  }
  // espera um toque / Enter / Espaço (ou o pulo)
  function tapWait(C){ return new Promise(r => { C.next = r; }); }
  async function typeText(C, txt){
    const p = C.el.querySelector('.cn-txt'), more = C.el.querySelector('.cn-more');
    more.hidden = true; p.textContent = '';
    const cps = 38 * speed(); let i = 0; C.typing = true;
    await new Promise(done => {
      C.finish = () => { i = txt.length; };
      const tick = () => {
        if (C.dead) return done();
        i = Math.min(txt.length, i + Math.max(1, Math.round(cps / 30)));
        p.textContent = txt.slice(0, i);
        if (i >= txt.length) return done();
        C.tt = setTimeout(tick, 1000 / 30);
      };
      tick();
    });
    C.typing = false; C.finish = null; p.textContent = txt; more.hidden = false;
  }
  async function step(C, st){
    const g = C.g, D = calm() ? 0 : 1, stage = C.el.querySelector('.cn-stage');
    if (st.bg) {
      const [a, b] = C.el.querySelectorAll('.cn-bg'); const top = C.bgFlip ? a : b, low = C.bgFlip ? b : a; C.bgFlip = !C.bgFlip;
      top.style.backgroundImage = `url("${st.bg}")`; top.dataset.bg = st.bg; g.set(top, { opacity: 0, zIndex: 1 }); g.set(low, { zIndex: 0 });
      await g.to(top, { opacity: 1, duration: .6 * D });
    }
    if (st.title) {
      const t = C.el.querySelector('.cn-title'); t.querySelector('b').textContent = fill(st.title); t.querySelector('small').textContent = fill(st.sub || ''); t.hidden = false;
      await g.fromTo(t, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .5 * D });
      await g.to(t, { opacity: 0, duration: .5 * D, delay: 1.4 / speed() }); t.hidden = true;
    }
    if (st.actor) {
      const a = document.createElement('div'); a.className = 'cn-actor cn-' + (st.kind || 'npc'); a.dataset.id = st.actor;
      a.innerHTML = actorHtml(st) + '<span class="cn-emote" hidden></span>'; stage.appendChild(a); C.actors[st.actor] = a;
      if (st.flip) a.classList.add('flip');
      const x = (st.x ?? 50) + '%';
      const from = st.from === 'left' ? { left: '-20%' } : st.from === 'right' ? { left: '120%' } : st.from === 'up' ? { left: x, y: -40, opacity: 0 } : { left: x, opacity: 0 };
      await g.fromTo(a, from, { left: x, y: 0, opacity: 1, duration: (st.t || .9) * D, ease: st.from === 'up' ? 'back.out(2)' : 'power1.out' });
    }
    if (st.move) { const a = C.actors[st.move]; if (a) await g.to(a, { left: st.x + '%', duration: (st.t || .8) * D, ease: 'power1.inOut' }); }
    if (st.hop) { const a = C.actors[st.hop]; if (a && D) await g.to(a, { y: -26, duration: .16, yoyo: true, repeat: st.n ? st.n * 2 - 1 : 3, ease: 'power1.out' }); }
    if (st.emote) {
      const a = C.actors[st.emote]; if (a) { const e = a.querySelector('.cn-emote'); e.textContent = st.icon || '!'; e.hidden = false;
        await g.fromTo(e, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: .25 * D, ease: 'back.out(3)' });
        await g.to(e, { opacity: 0, duration: .2 * D, delay: .7 }); e.hidden = true; }
    }
    if (st.flash) { const f = C.el.querySelector('.cn-flash'); f.style.background = st.flash; if (D) await g.fromTo(f, { opacity: .9 }, { opacity: 0, duration: .5 }); }
    if (st.wait) await new Promise(r => { C.tt = setTimeout(r, st.wait * 1000 / speed()); });
    if (st.say) {
      const box = C.el.querySelector('.cn-box'); box.querySelector('.cn-who').textContent = fill(st.who || ''); box.querySelector('.cn-who').hidden = !st.who;
      Object.values(C.actors).forEach(a => a.classList.toggle('talk', a.dataset.id === st.focus));
      if (box.hidden) { box.hidden = false; await g.fromTo(box, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .25 * D }); }
      await typeText(C, fill(st.say)); if (C.dead) return;
      try { Music.blip(740, .04); } catch (e) {}
      await tapWait(C);
    }
    if (st.leave) {
      const a = C.actors[st.leave]; if (a) {
        const to = st.to === 'left' ? { left: '-20%' } : st.to === 'right' ? { left: '120%' } : { opacity: 0 };
        await g.to(a, { ...to, duration: (st.t || .8) * D, ease: 'power1.in' }); a.remove(); delete C.actors[st.leave];
      }
    }
  }
  function close(C){
    if (C.dead) return; C.dead = true; clearTimeout(C.tt);
    removeEventListener('keydown', C.key, true);
    const el = C.el; if (C.g) C.g.killTweensOf(el.querySelectorAll('*'));
    el.classList.add('out'); setTimeout(() => el.remove(), calm() ? 0 : 260);
    if (C.next) C.next(); cur = null;
    if (C.back && C.back.isConnected) try { C.back.focus({ preventScroll: true }); } catch (e) {}
    if (C.done) C.done();
  }
  // toca a cena; devolve uma promessa que termina quando ela acaba ou é pulada
  async function play(name){
    if (cur) return;
    const C = cur = { actors: {}, el: build(), dead: false, back: document.activeElement };
    const p = new Promise(r => { C.done = r; });
    const adv = () => { if (C.typing && C.finish) C.finish(); else if (C.next) { const n = C.next; C.next = null; n(); } };
    C.el.addEventListener('click', e => { if (e.target.closest('.cn-skip')) { close(C); return; } adv(); });
    C.key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(C); return; }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'z' || e.key === 'Z') { e.preventDefault(); e.stopPropagation(); adv(); return; }
      if (/^Arrow|^[wasd]$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener('keydown', C.key, true);
    setTimeout(() => { const b = C.el.querySelector('.cn-skip'); if (b && !C.dead) b.focus({ preventScroll: true }); }, 30);
    // v59: o roteiro roda à parte; a promessa termina quando a cena acaba OU é pulada (pular corta animações no meio,
    // e o passo que estava tocando nunca termina, por isso quem espera a cena não pode depender do fim do roteiro)
    (async () => {
      try {
        const [g, steps] = await Promise.all([loadGsap(), fetchJSON(`data/cenas/${name}.json`)]);
        C.g = g;
        for (const st of steps) { if (C.dead) break; await step(C, st); }
      } catch (e) { console.warn('cena', name, e && e.message); }
      close(C);
    })();
    return p;
  }
  // primeira vez no mapa: cena de chegada (uma vez por perfil neste aparelho)
  const seenKey = () => 'pokehub-cena-chegada-' + ((typeof Rank !== 'undefined' && Rank.me && Rank.me.id) || 'anon');
  function maybeArrival(){
    if (location.hash !== '#mapa' || cur || store.get(seenKey()) === '1') return;
    if (typeof Rank === 'undefined' || !Rank.me) return;
    store.set(seenKey(), '1');
    setTimeout(() => { if (location.hash === '#mapa') play('chegada'); }, 600);
  }
  addEventListener('hashchange', maybeArrival);
  addEventListener('load', () => setTimeout(maybeArrival, 2500));
  return { play, maybeArrival, get playing(){ return !!cur; } };
})();
