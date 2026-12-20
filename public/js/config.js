// ---------- v49: Configurações. Som (música e efeitos separados), velocidade das batalhas e do texto,
// reduzir animações, tamanho do texto, vibração e modo economia. Tudo fica salvo no aparelho (localStorage 'pokehub-cfg').
// Carrega logo depois do core.js: batalha.js lê Cfg.calm() para a variável global `reduced`.
const Cfg = (() => {
  const KEY = 'pokehub-cfg', SYS = matchMedia('(prefers-reduced-motion: reduce)');
  const DEF = { spd: 1, calm: false, zoom: 1, vib: true, saver: false };
  let c = {}; try { c = JSON.parse(store.get(KEY) || '{}') || {}; } catch (e) { c = {}; }
  c = Object.assign({}, DEF, c);
  const subs = [];
  const calm = () => SYS.matches || !!c.calm || !!c.saver;
  function body(){
    const b = document.body; if (!b) return;
    b.classList.toggle('cfg-calm', !!(c.calm || c.saver));
    b.classList.toggle('cfg-saver', !!c.saver);
    b.classList.toggle('cfg-big', c.zoom > 1);
    b.style.setProperty('--cfg-zoom', c.zoom);
  }
  function emit(){ body(); subs.forEach(f => { try { f(c); } catch (e) { console.warn('cfg', e); } }); }
  function set(k, v){ c[k] = v; store.set(KEY, JSON.stringify(c)); emit(); }
  function reset(){ c = Object.assign({}, DEF); store.set(KEY, JSON.stringify(c)); emit(); }
  SYS.addEventListener && SYS.addEventListener('change', emit);
  // vibração curta nos momentos importantes (só em aparelhos que vibram; iPhone não tem essa função no navegador)
  const canVib = typeof navigator.vibrate === 'function';
  const PAT = { catch: [30, 40, 70], shiny: [20, 30, 20, 30, 90], item: [25], nope: [60], escape: [40, 30, 40], heart: [15] };
  function buzz(kind){ if (!c.vib || !canVib || !PAT[kind] || document.hidden) return; try { navigator.vibrate(PAT[kind]); } catch (e) {} }
  body();
  return { get: k => c[k], set, reset, on: f => subs.push(f), calm, buzz, canVib, sysCalm: () => SYS.matches };
})();

// janela de configurações (abre pelo botão Ajustes do menu, pelo painel de som ou pelo endereço #config)
const CfgUI = (() => {
  const SPD = [[1, 'Normal'], [2, 'Rápida'], [4, 'Muito rápida']];
  const ZOOM = [[1, 'Normal'], [1.12, 'Grande'], [1.25, 'Maior']];
  const sw = (id, on, label, desc, dis) => `<div class="cf-row"><span class="cf-lb"><b id="${id}-l">${label}</b><small>${desc}</small></span>
    <button class="cf-sw" id="${id}" type="button" role="switch" aria-checked="${on}" aria-labelledby="${id}-l"${dis ? ' disabled' : ''}><i></i></button></div>`;
  const seg = (k, opts, cur, label) => `<div class="cf-row cf-col"><span class="cf-lb"><b>${label}</b></span>
    <div class="cf-seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${+cur === v}">${t}</button>`).join('')}</div></div>`;
  function html(){
    const m = Music.get();
    return `<h2 class="rw-h">CONFIGURAÇÕES</h2>
      <p class="rw-sub">Tudo fica salvo neste aparelho e vale na hora.</p>
      <section class="cf-sec" aria-label="Som"><h3>Som</h3>
        <div class="cf-row cf-col"><label class="cf-lb" for="cfmus"><b>Música</b><span class="num" id="cfmusv">${m.vol}%</span></label>
          <input type="range" id="cfmus" min="0" max="100" step="5" value="${m.vol}"></div>
        <div class="cf-row cf-col"><label class="cf-lb" for="cffx"><b>Efeitos sonoros</b><span class="num" id="cffxv">${m.fx}%</span></label>
          <input type="range" id="cffx" min="0" max="100" step="5" value="${m.fx}"></div>
        ${sw('cfmute', !m.muted, 'Som ligado', 'Desligue para jogar em silêncio.')}
      </section>
      <section class="cf-sec" aria-label="Jogo"><h3>Jogo</h3>
        ${seg('spd', SPD, Cfg.get('spd'), 'Velocidade das batalhas e do texto')}
      </section>
      <section class="cf-sec" aria-label="Tela"><h3>Tela</h3>
        ${seg('zoom', ZOOM, Cfg.get('zoom'), 'Tamanho do texto')}
        ${sw('cfcalm', Cfg.calm(), 'Reduzir animações', Cfg.sysCalm() ? 'Seu aparelho já pede menos movimento, então fica sempre ligado.' : 'Tira tremidas, brilhos e transições.', Cfg.sysCalm() || Cfg.get('saver'))}
        ${sw('cfsaver', Cfg.get('saver'), 'Modo economia', 'Para a música e as animações para gastar menos bateria.')}
      </section>
      <section class="cf-sec" aria-label="Celular"><h3>Celular</h3>
        ${sw('cfvib', Cfg.canVib && Cfg.get('vib'), 'Vibração', Cfg.canVib ? 'Vibra ao capturar, achar brilhante ou ganhar item.' : 'Este aparelho ou navegador não deixa o site vibrar.', !Cfg.canVib)}
      </section>
      <div class="cf-foot"><button class="btn" id="cfreset" type="button">Restaurar padrão</button><span class="rw-foot" data-versao>v${VERSAO.n}</span></div>`;
  }
  function draw(){
    const m = Pop.el; if (!m || m.id !== 'cfgpop') return;
    const a = document.activeElement, key = a && m.contains(a) ? (a.id ? '#' + a.id : a.dataset.k ? `[data-k="${a.dataset.k}"][data-v="${a.dataset.v}"]` : '') : '';
    const y = m.scrollTop; m.querySelector('.rwin').innerHTML = html(); m.scrollTop = y;
    const f = key && m.querySelector(key); if (f) f.focus({ preventScroll: true });
  }
  function open(){
    const m = Pop.open('cfgpop', html(), 'Configurações'); m.classList.add('cfgmodal');
    m.addEventListener('input', e => {
      if (e.target.id === 'cfmus') { Music.set({ vol: +e.target.value }); m.querySelector('#cfmusv').textContent = e.target.value + '%'; }
      if (e.target.id === 'cffx') { Music.set({ fx: +e.target.value }); m.querySelector('#cffxv').textContent = e.target.value + '%'; }
    });
    m.addEventListener('change', e => {
      if (e.target.id === 'cffx') Music.blip(880, .08);
      const t = m.querySelector('#cfmute'); if (t) t.setAttribute('aria-checked', !Music.get().muted);
    });
    m.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled || b.classList.contains('rwx')) return;
      if (b.dataset.k) { Cfg.set(b.dataset.k, +b.dataset.v); Music.blip(990, .05); draw(); return; }
      if (b.id === 'cfmute') Music.set({ muted: !Music.get().muted });
      if (b.id === 'cfcalm') Cfg.set('calm', !Cfg.get('calm'));
      if (b.id === 'cfsaver') Cfg.set('saver', !Cfg.get('saver'));
      if (b.id === 'cfvib') { Cfg.set('vib', !Cfg.get('vib')); if (Cfg.get('vib')) Cfg.buzz('item'); }
      if (b.id === 'cfreset') { Cfg.reset(); Music.set({ vol: 45, fx: 60, muted: false }); }
      Music.blip(990, .05); draw();
    });
  }
  // a velocidade da batalha (seletor dentro da partida) e a das configurações são a mesma
  const sp = document.getElementById('bspeed');
  if (sp) {
    sp.value = String(Cfg.get('spd'));
    sp.addEventListener('change', () => Cfg.set('spd', +sp.value || 1));
    Cfg.on(c => { if (+sp.value !== c.spd) sp.value = String(c.spd); });
  }
  return { open };
})();
