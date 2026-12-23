// ---------- v70 (2026-12-21): Café da Vila (#cafe). Minijogo com regras próprias: 90 s atrás do balcão. Cada Pokémon
// cliente pede uma bebida (base + extra + cobertura); monte o copo e sirva antes que a paciência dele acabe.
// O servidor guarda o turno e limita os pedidos pelo tempo (migração 0050: 3 turnos por dia).
const Cafe = (() => {
  const TIME = 90, SEATS = 3, MISS = 3;
  // ícones 12x12 em pixel art: cada letra é uma cor
  const PAL = { k: '#1a1a1a', w: '#ffffff', c: '#f4efe6', g: '#c8d4e0', b: '#2e1a0e', t: '#c9a23a', h: '#a0522d', y: '#ffd34d', o: '#d08a1e', i: '#bfe9ff', l: '#7fd0ff',
    n: '#9a5a2a', m: '#c98a4a', u: '#3f7fe0', d: '#22489a', f: '#2f7a2c', p: '#ffb0c8', r: '#e23b3b' };
  const CUP = ['............', '.kkkkkkkkkk.', '.kLLLLLLLLkkk', '.kLLLLLLLLk.k', '.kLLLLLLLLk.k', '.kLLLLLLLLkkk', '.kLLLLLLLLk..', '..kLLLLLLk...', '..kkkkkkkk...', '............', '.kkkkkkkkkk.', '............'];
  const ART = {
    cafe: CUP.map(r => r.replace(/L/g, 'b')), cha: CUP.map(r => r.replace(/L/g, 't')), choco: CUP.map(r => r.replace(/L/g, 'h')), leite: CUP.map(r => r.replace(/L/g, 'c')),
    mel: ['....kkkk....', '...kwwwwk...', '...kkkkkk...', '..kyyyyyyk..', '.kyyyyyyyyk.', '.kyyoyyyyyk.', '.kyyyyyyyyk.', '.kyyyyyyoyk.', '.kyyyyyyyyk.', '..kyyyyyyk..', '...kkkkkk...', '............'],
    gelo: ['............', '...kkkkkk...', '..kiiiiiik..', '.kiwwiiiiik.', '.kiwiiiiiik.', '.kiiiiiillk.', '.kiiiiilllk.', '.kiiiiilllk.', '..kllllllk..', '...kkkkkk...', '............', '............'],
    canela: ['............', '.........kk.', '........kmk.', '.......kmnk.', '......kmnk..', '.....kmnk...', '....kmnk....', '...kmnk.....', '..kmnk......', '.kmnk.......', '.kkk........', '............'],
    chantili: ['............', '.....kk.....', '....kwwk....', '...kwwwgk...', '..kwwwwwgk..', '..kwgwwwwk..', '.kwwwwwwwgk.', '.kwwwgwwwwk.', '.kwwwwwwwgk.', '..kkkkkkkk..', '............', '............'],
    oran: ['......kk....', '.....kfk....', '....kffk....', '...kkkkkk...', '..kuuuuuuk..', '.kuluuuuudk.', '.kuuuuuuudk.', '.kuuuuuuudk.', '.kuuuuuddk..', '..kdddddk...', '...kkkkk....', '............'],
    biscoito: ['............', '...kkkkkk...', '..kmmmmmmk..', '.kmmnmmmmmk.', '.kmmmmmnmmk.', '.kmmmmmmmmk.', '.kmnmmmmmmk.', '.kmmmmmnmmk.', '..kmmmmmmk..', '...kkkkkk...', '............', '............'],
  };
  const ING = {
    cafe: { n: 'Café', cat: 0, key: '1' }, cha: { n: 'Chá', cat: 0, key: '2' }, choco: { n: 'Chocolate', cat: 0, key: '3' }, leite: { n: 'Leite', cat: 0, key: '4' },
    mel: { n: 'Mel', cat: 1, key: 'Q' }, gelo: { n: 'Gelo', cat: 1, key: 'W' }, canela: { n: 'Canela', cat: 1, key: 'E' },
    chantili: { n: 'Chantili', cat: 2, key: 'A' }, oran: { n: 'Fruta Oran', cat: 2, key: 'S' }, biscoito: { n: 'Biscoito', cat: 2, key: 'D' },
  };
  const CAT = [['cafe', 'cha', 'choco', 'leite'], ['mel', 'gelo', 'canela'], ['chantili', 'oran', 'biscoito']];
  const CATN = ['Base', 'Extra', 'Cobertura'];
  const GUESTS = [1, 4, 7, 25, 35, 39, 52, 54, 79, 104, 133, 143, 152, 155, 158, 172, 173, 174, 175, 183, 194, 216, 252, 255, 258, 280, 300, 393, 396, 427, 509, 570, 650, 653, 656];
  const K = { phase: 'lobby', st: null, g: null, busy: false, active: false, tick: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#kfbody');
  const say = t => { const m = $('#kfmsg'); if (m) m.innerHTML = t; };
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const lkey = () => 'pokehub-cafe:' + (Rank.me && Rank.me.id || 'local');
  const spr = sp => S.front[sp] || '';
  const nm = sp => (typeof Safari !== 'undefined' && Safari.nameOf) ? Safari.nameOf(sp) : '#' + sp;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function icon(id, px){
    const rows = ART[id], s = px || 36;
    let r = ''; rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = PAL[row[x]]; if (c) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`; } });
    return `<svg class="kf-ico" viewBox="0 0 13 12" width="${s}" height="${Math.round(s * 12 / 13)}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
  }

  // ----- estado
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) Object.assign(d, { day: today(), shifts: 0 }); d.best = d.best || 0; return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    K.st = null;
    if (online()) { try { K.st = one(await Rank.rpc('pokehub_cafe_state', ids())); } catch (e) { console.warn('cafe', e.message); K.st = null; } }
    if (!K.st) { const d = lload(); K.st = { local: true, shifts_today: d.shifts, day_limit: 3, best_served: d.best }; }
    hud();
  }
  function hud(){
    const s = K.st || { shifts_today: 0, day_limit: 3, best_served: 0 };
    $('#kfday').textContent = `HOJE ${s.shifts_today}/${s.day_limit}`;
    $('#kfbest').innerHTML = `Recorde <b>${s.best_served || 0}</b> ${s.best_served === 1 ? 'pedido' : 'pedidos'}`;
  }

  // ----- saguão
  function lobby(){
    K.phase = 'lobby';
    const s = K.st, left = s.day_limit - s.shifts_today;
    body().innerHTML = `<div class="kf-lobby">
      <div class="kf-sign" aria-hidden="true">${icon('cafe', 48)}${icon('chantili', 48)}${icon('cha', 48)}</div>
      <p class="kf-intro">Um turno de <b>90 segundos</b> no balcão do Café. Cada cliente pede uma bebida com <b>base</b>, <b>extra</b> e <b>cobertura</b>. Toque nos ingredientes para montar o copo e em <b>Servir</b>. Sirva rápido: a <b>paciência</b> de cada cliente vai acabando, e com 3 clientes indo embora o turno fecha.</p>
      <p class="kf-keys"><b>No PC:</b> 1 a 4 escolhem a base, Q W E o extra, A S D a cobertura; espaço serve e X joga o copo fora.</p>
      <button type="button" class="btn primary kf-go" id="kfgo" ${left > 0 ? '' : 'disabled'}>${left > 0 ? 'Abrir o Café' : 'Volte amanhã'}</button>
      <p class="kf-small">${left > 0 ? `${falt(left)} <b>${left}</b> turno${left === 1 ? '' : 's'} hoje. Cada pedido vale 6 PokéMoedas, +3 se o cliente ainda estava com mais da metade da paciência. Com 12 pedidos num turno, ganha 1 doce.` : 'Os turnos de hoje acabaram.'}</p></div>`;
    say(s.local ? 'Sem conexão: dá para jogar e ganhar PokéMoedas, mas o doce só vem com a conta conectada.' : '');
  }

  // ----- turno
  async function start(){
    if (K.busy || K.phase !== 'lobby') return; K.busy = true;
    try {
      if (!K.st.local) {
        try { K.st = one(await Rank.rpc('pokehub_cafe_start', ids())); hud(); }
        catch (e) { Music.fx('nope'); say(/limite/.test(e.message) ? 'Os turnos de hoje acabaram. Volte amanhã!' : 'Sem conexão com o servidor. Tente de novo.'); return; }
      } else { const d = lload(); d.shifts++; lsave(d); K.st.shifts_today = d.shifts; hud(); }
      K.g = { wall0: Date.now(), seats: Array(SEATS).fill(null), cup: [null, null, null], served: 0, perfect: 0, miss: 0, next: 1.2, over: false, last: Date.now() };
      K.phase = 'play'; arena(); say('O Café abriu! Os primeiros clientes já vêm aí.');
      clearInterval(K.tick); K.tick = setInterval(tick, 100);
    } finally { K.busy = false; }
  }
  function arena(){
    body().innerHTML = `<div class="kf-play">
      <div class="kf-bars"><span class="kf-time num" id="kftime">${TIME}</span><span class="kf-served">Servidos <b class="num" id="kfserved">0</b></span><span class="kf-miss" id="kfmiss" aria-label="Clientes que foram embora"></span></div>
      <div class="kf-counter" id="kfseats">${Array.from({ length: SEATS }, (_, i) => `<div class="kf-seat" data-seat="${i}"></div>`).join('')}</div>
      <div class="kf-work">
        <div class="kf-cupbox"><div class="kf-cup" id="kfcup"></div>
          <div class="kf-cupbtn"><button type="button" class="btn primary" id="kfserve">Servir</button><button type="button" class="btn" id="kftrash">Jogar fora</button></div></div>
        <div class="kf-shelf">${CAT.map((ids_, c) => `<div class="kf-row"><span class="kf-cat">${CATN[c]}</span>${ids_.map(id => `<button type="button" class="kf-ing" data-ing="${id}" aria-label="${ING[id].n}">${icon(id, 34)}<small>${ING[id].n}</small><kbd>${ING[id].key}</kbd></button>`).join('')}</div>`).join('')}</div>
      </div>
      <div class="kf-end"><button type="button" class="btn" id="kfstop">Fechar o Café</button></div></div>`;
    seats(); cup(); bars();
  }
  function bars(){
    const g = K.g; if (!g) return;
    const left = Math.max(0, TIME - (Date.now() - g.wall0) / 1000);
    const t = $('#kftime'); if (t) { t.textContent = Math.ceil(left); t.classList.toggle('low', left <= 15); }
    const s = $('#kfserved'); if (s) s.textContent = g.served;
    const m = $('#kfmiss'); if (m) m.innerHTML = Array.from({ length: MISS }, (_, i) => `<i class="${i < g.miss ? 'on' : ''}"></i>`).join('');
  }
  function seats(){
    const g = K.g;
    document.querySelectorAll('.kf-seat').forEach((el, i) => {
      const c = g.seats[i];
      if (!c) { el.className = 'kf-seat empty'; el.innerHTML = '<span class="kf-wait">Mesa livre</span>'; return; }
      el.className = 'kf-seat' + (c.happy ? ' happy' : c.sad ? ' sad' : '');
      el.innerHTML = `<div class="kf-bub">${c.order.map(id => icon(id, 30)).join('')}</div><img src="${spr(c.sp)}" alt="${esc(nm(c.sp))}"><div class="kf-pat"><i></i></div>`;
    });
    patience();
  }
  function patience(){
    const g = K.g;
    document.querySelectorAll('.kf-seat').forEach((el, i) => {
      const c = g.seats[i], bar = el.querySelector('.kf-pat'); if (!c || !bar) return;
      const k = Math.max(0, c.left / c.max); bar.firstElementChild.style.width = (k * 100).toFixed(1) + '%'; bar.classList.toggle('low', k < .35); bar.classList.toggle('mid', k >= .35 && k < .5);
    });
  }
  function cup(){
    const g = K.g, el = $('#kfcup'); if (!el) return;
    const [b, x, t] = g.cup;
    el.innerHTML = `<div class="kf-cupart">${icon(b || 'leite', 96).replace('<svg', `<svg style="${b ? '' : 'opacity:.25'}"`)}</div>
      <div class="kf-layers">${[0, 1, 2].map(i => g.cup[i] ? `<span class="on">${icon(g.cup[i], 28)}${ING[g.cup[i]].n}</span>` : `<span>${CATN[i]}?</span>`).join('')}</div>`;
  }
  function order(){
    // no começo do turno os pedidos são mais simples (sem extra)
    const el = (Date.now() - K.g.wall0) / 1000;
    const o = [pick(CAT[0]), el < 20 ? null : pick(CAT[1]), pick(CAT[2])];
    return o.filter(Boolean);
  }
  function tick(){
    const g = K.g; if (!g || K.phase !== 'play') return;
    const now = Date.now(), dt = (now - g.last) / 1000; g.last = now;
    const el = (now - g.wall0) / 1000;
    if (el >= TIME) return end('time');
    // chegada de clientes
    g.next -= dt;
    const free = g.seats.map((c, i) => c ? -1 : i).filter(i => i >= 0);
    if (g.next <= 0 && free.length) {
      const i = pick(free), max = Math.max(13, 22 - el / 10);
      g.seats[i] = { sp: pick(GUESTS), order: order(), left: max, max };
      g.next = 2.5 + Math.random() * 2.5 - Math.min(1.5, el / 60); Music.fx('pop'); seats();
    }
    // paciência
    let changed = false;
    g.seats.forEach((c, i) => {
      if (!c) return;
      if (c.happy || c.sad) { c.gone -= dt; if (c.gone <= 0) { g.seats[i] = null; changed = true; } return; }
      c.left -= dt;
      if (c.left <= 0) {
        c.sad = true; c.gone = .9; g.miss++; changed = true; Music.fx('nope');
        say(`O ${esc(nm(c.sp))} cansou de esperar e foi embora.`);
      }
    });
    if (changed) seats(); else patience();
    bars();
    if (g.miss >= MISS) end('miss');
  }

  // ----- balcão
  function add(id){
    const g = K.g; if (!g || K.phase !== 'play') return;
    const c = ING[id].cat; g.cup[c] = id; Music.blip(520 + c * 90, .03); cup();
    const btn = document.querySelector(`[data-ing="${id}"]`); if (btn) { btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); }
  }
  function trash(){ const g = K.g; if (!g || K.phase !== 'play') return; g.cup = [null, null, null]; cup(); }
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  function serve(){
    const g = K.g; if (!g || K.phase !== 'play') return;
    const mine = g.cup.filter(Boolean);
    if (!mine.length) { say('O copo está vazio: escolha os ingredientes primeiro.'); return; }
    // atende quem pediu exatamente isso (o que tiver menos paciência primeiro)
    let best = -1;
    g.seats.forEach((c, i) => { if (c && !c.happy && !c.sad && same(c.order, mine) && (best < 0 || c.left < g.seats[best].left)) best = i; });
    if (best < 0) { g.cup = [null, null, null]; cup(); Music.fx('nope'); say('Ninguém pediu essa bebida. O copo foi para a pia.'); shake(); return; }
    const c = g.seats[best], perf = c.left / c.max > .5;
    c.happy = true; c.gone = .8; g.served++; if (perf) g.perfect++;
    g.cup = [null, null, null]; cup(); seats(); bars();
    Music.fx(perf ? 'catch' : 'item');
    say(perf ? `<b>${esc(nm(c.sp))}</b> amou! Pedido perfeito.` : `<b>${esc(nm(c.sp))}</b> recebeu o pedido.`);
  }
  function shake(){ const el = $('#kfcup'); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } }

  // ----- fim
  async function end(why){
    const g = K.g; if (!g || g.over) return; g.over = true; K.phase = 'judge';
    clearInterval(K.tick); document.querySelectorAll('#kfbody button').forEach(b => b.disabled = true);
    say(why === 'time' ? 'Fim do turno! Fechando o caixa...' : why === 'miss' ? 'Três clientes foram embora: o Café fechou mais cedo.' : 'Você fechou o Café.');
    // o turno precisa de pelo menos 3 s por pedido para valer
    const wait = g.served * 3000 + 400 - (Date.now() - g.wall0);
    if (wait > 0) await new Promise(z => setTimeout(z, wait));
    let res = null;
    if (!K.st.local) { try { res = one(await Rank.rpc('pokehub_cafe_end', { ...ids(), p_served: g.served, p_perfect: g.perfect })); K.st = res; } catch (e) { console.warn('cafe', e.message); } }
    if (!res) {
      const c = g.served * 6 + g.perfect * 3; if (c) Market.credit(c, null);
      const d = lload(), rec = g.served > d.best; d.best = Math.max(d.best, g.served); lsave(d); if (K.st.local) K.st.best_served = d.best;
      res = { served: g.served, perfect: g.perfect, record: rec, coins_gained: c, candy_gained: 0, local: true };
    } else if (res.coins_gained) Market.credit(res.coins_gained, res.coins);
    hud(); result(res);
  }
  function result(res){
    K.phase = 'result';
    const why = res.reason === 'sem_turno' ? 'Este turno não estava mais aberto no servidor.' : '';
    Pop.open('cfres', `<h2 class="rw-h">${why ? 'NÃO VALEU' : 'CAIXA FECHADO'}</h2>
      ${why ? `<p class="rw-sub">${why}</p>` : `<p class="kf-final num">${res.served}</p><p class="rw-sub kf-pts">${res.record ? '<b>Novo recorde!</b> ' : ''}pedido${res.served === 1 ? '' : 's'} servido${res.served === 1 ? '' : 's'}, ${res.perfect} perfeito${res.perfect === 1 ? '' : 's'}</p>`}
      ${res.coins_gained ? `<p class="dg-coins"><i class="coin" aria-hidden="true"></i> +${res.coins_gained} PokéMoedas</p>` : ''}
      ${res.candy_gained ? `<p class="dg-coins">+${res.candy_gained} doce</p>` : ''}`, 'Resultado do Café');
    if (res.served >= 12 && typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
    K.g = null; lobby();
  }

  // ----- eventos
  $('#kfbody').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#kfgo')) { start(); return; }
    const ing = t.closest('[data-ing]'); if (ing) { add(ing.dataset.ing); return; }
    if (t.closest('#kfserve')) { serve(); return; }
    if (t.closest('#kftrash')) { trash(); return; }
    if (t.closest('#kfstop') && K.phase === 'play') { end('stop'); return; }
  });
  addEventListener('keydown', e => {
    if (K.phase !== 'play' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toUpperCase();
    const id = Object.keys(ING).find(x => ING[x].key === k);
    if (id) { add(id); e.preventDefault(); }
    else if (k === ' ' || k === 'ENTER') { serve(); e.preventDefault(); }
    else if (k === 'X' || k === 'BACKSPACE') { trash(); e.preventDefault(); }
  });
  async function enter(){
    K.active = true;
    if (K.phase === 'play' || K.phase === 'judge') return;
    body().innerHTML = '<div class="rnote">Abrindo as portas do Café...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    if (K.active && K.phase === 'lobby') lobby();
  }
  function leave(){
    if (!K.active) return; K.active = false;
    // sair no meio fecha o turno com o que já foi servido
    if (K.phase === 'play' && K.g) end('stop');
  }
  Rank.onProfile(() => { clearInterval(K.tick); K.st = null; K.g = null; K.phase = 'lobby'; });
  return { enter, leave, load, get phase(){ return K.phase; }, _k: K, add, serve };
})();
