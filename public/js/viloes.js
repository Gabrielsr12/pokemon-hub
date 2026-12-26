// ---------- v36 (2026-12-19): Equipe Eclipse, o trio de vilões do mapa. Inspirado na dupla de vilões com o Pokémon
// falante que persegue o herói no anime (sem copiar ninguém): Vera, Dante e o Purrloin falante Bigode aparecem em algum
// ponto da rua com um saco de coisas roubadas da vila. Fale com eles para batalhar; ao vencer, você recupera o saco
// (o prêmio) e o trio sai voando pelos ares. Até 3 vezes por dia, cada vez mais fortes. Regras no banco: migração 0032.
// v103: a luta (#viloes) entra no histórico em cima da tela de onde veio, com uma marca. Sair dela volta para essa tela; se
// empilhasse outra por cima, o botão voltar do celular cairia de novo em #viloes e ficaria preso na Vila.
function openVil(){ if (location.hash !== '#viloes') { location.hash = 'viloes'; history.replaceState({ luta: 1 }, ''); } }
// to = tela de destino; vazio = a tela que estiver antes da luta
function leaveVil(to){
  if (location.hash !== '#viloes') { location.hash = to || 'mapa'; return; }
  const put = h => { if (location.hash !== '#' + h) history.replaceState(null, '', '#' + h); };
  if (history.state && history.state.luta) { if (to) addEventListener('popstate', () => put(to), { once: true }); history.back(); }   // o hashchange que vem depois abre a tela
  else { put(to || 'mapa'); routeVT(); }
}
const Vil = (() => {
  const SPOTS = [490, 1000, 1290, 1960, 2140, 2300];   // longe das portas e das pessoas
  const NAMES = 'Equipe Eclipse';
  // times por round (tipos Venenoso e Sombrio); o último é sempre o Purrloin/Liepard do Bigode
  const TEAMS = [
    [[23, 109, 41, 261, 509], 48],
    [[24, 110, 42, 434, 228, 510], 52],
    [[24, 110, 169, 435, 229, 510], 56]];
  const V = { st: null, loaded: false, blast: 0, blastX: 0, img: {}, busy: false, last: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-viloes:' + (Rank.me && Rank.me.id || 'local');
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };

  // ----- estado (servidor, ou navegador sem conexão)
  function lload(){
    let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {}
    d = d && typeof d === 'object' ? d : {};
    if (d.day !== today()) Object.assign(d, { day: today(), wins: 0, next: 0, spot: Math.floor(Math.random() * SPOTS.length) });
    return d;
  }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  function fromLocal(d){ return { present: d.wins < 3 && Date.now() >= d.next, spot: d.spot, round: Math.min(3, d.wins + 1), wins_today: d.wins, total_wins: d.total || 0, local: true }; }
  async function load(){
    if (!Rank.me) return null;
    if (online()) { try { V.st = one(await Rank.rpc('pokehub_villain_state', ids())); V.skew = Date.parse(V.st.server_now) - Date.now(); } catch (e) { console.warn('viloes', e.message); V.st = null; } }
    if (!V.st || !online()) V.st = fromLocal(lload());
    V.loaded = true; return V.st;
  }
  const present = () => !!(V.st && V.st.present);
  const x = () => V.st ? SPOTS[((V.st.spot % SPOTS.length) + SPOTS.length) % SPOTS.length] : -999;
  const round = () => V.st ? V.st.round : 1;

  // ----- sprites: treinadores do Showdown recortados e o Purrloin do Pokédex
  function crop(src, key, H){
    if (V.img[key]) return V.img[key];
    const o = V.img[key] = { ok: false };
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, im.width, im.height).data; let x0 = im.width, x1 = 0, y0 = im.height, y1 = 0;
      for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 40) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < x0) return;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, k = H / h, W = Math.max(1, Math.round(w * k));
      const q = document.createElement('canvas'); q.width = W; q.height = H; const qg = q.getContext('2d'); qg.imageSmoothingEnabled = false;
      qg.drawImage(im, x0, y0, w, h, 0, 0, W, H);
      Object.assign(o, { ok: true, c: q, w: W, h: H });
    };
    im.src = src; return o;
  }
  const sprites = () => [
    crop((window.TRAINER_PNG || {}).rocketgruntf || '', 'vera', 27),
    crop((window.TRAINER_PNG || {}).rocketgrunt || '', 'dante', 28),
    crop(S.front[509] || '', 'bigode', 15)];

  // ----- desenho no mapa (chamado por mapa.js depois das pessoas)
  function draw(l, cx, BY, t, px){
    const sp = sprites();
    // decolando: o trio sobe girando e vira uma estrelinha
    if (V.blast) {
      const k = Math.max(0, (performance.now() - V.blast) / 2400); if (k > 1.4) { V.blast = 0; return; }
      const bx = V.blastX - cx;
      if (k < 1) {
        const y = BY - 6 - k * k * 150, s = 1 - k * .7;
        l.save(); l.translate(bx, y); l.rotate(k * 9); l.scale(s, s);
        sp.forEach((o, i) => { if (o.ok) l.drawImage(o.c, Math.round((i - 1) * 12 - o.w / 2), Math.round(-o.h / 2)); });
        l.restore();
      } else { const a = (performance.now() / 60) | 0, y = BY - 160; l.fillStyle = a % 2 ? '#fff' : '#ffd34d'; l.fillRect(bx - 1, y - 4, 2, 8); l.fillRect(bx - 4, y - 1, 8, 2); }
      return;
    }
    if (!present()) return;
    const X = x(); if (X - cx < -40 || X - cx > l.canvas.width + 40) return;
    const sx = X - cx, look = px < X ? -1 : 1;
    // saco de coisas roubadas
    l.fillStyle = '#3f2631'; l.fillRect(sx + 18, BY - 11, 11, 11); l.fillStyle = '#b08a5a'; l.fillRect(sx + 19, BY - 10, 9, 9); l.fillStyle = '#8a6a40'; l.fillRect(sx + 22, BY - 13, 3, 3);
    l.fillStyle = '#ffd34d'; l.fillRect(sx + 21, BY - 7, 2, 2);
    const pos = [-12, 4, 12];
    sp.forEach((o, i) => {
      if (!o.ok) return;
      const bob = Math.floor(t * 2 + i) % 3 === 0 ? 1 : 0, dx = sx + pos[i];
      l.fillStyle = 'rgba(0,0,0,.22)'; l.fillRect(Math.round(dx - o.w * .3), BY - 1, Math.round(o.w * .6), 2);
      l.save(); l.translate(Math.round(dx), BY - o.h + bob);
      if (look > 0 && i === 2) { l.scale(-1, 1); l.drawImage(o.c, -Math.round(o.w / 2), 0); } else l.drawImage(o.c, -Math.round(o.w / 2), 0);
      l.restore();
    });
    // balão "!" piscando quando o jogador chega perto
    if (Math.abs(px - X) < 70 && Math.floor(t * 3) % 2 === 0) { const bx = sx + 4, by = BY - 44; l.fillStyle = '#1a1a1a'; l.fillRect(bx - 5, by - 1, 11, 13); l.fillStyle = '#fff'; l.fillRect(bx - 4, by, 9, 11); l.fillStyle = '#ef4a3f'; l.fillRect(bx - 1, by + 2, 3, 5); l.fillRect(bx - 1, by + 8, 3, 2); }
  }
  // perto o bastante para falar?
  const near = px => present() && Math.abs(px - x()) < 20;
  function lines(){
    const r = round();
    const intro = r === 1 ? ['VERA: Quando o sol se esconde atrás do morro...', 'DANTE: ...e a vila dorme sem desconfiar...', 'BIGODE: ...a Equipe Eclipse aparece pra levar o que brilhar! Prrr!',
      'VERA: Esse saco cheio de Poké Bolas agora é nosso. Quer de volta? Vai ter que batalhar!']
      : r === 2 ? ['DANTE: Você de novo?! A gente só estava... passeando com esse saco.', 'BIGODE: Desta vez o chefe mandou Pokémon mais fortes. Prepare-se, pirralho!']
      : ['VERA: Terceira vez no mesmo dia? Isso já é perseguição!', 'BIGODE: Juntamos tudo o que sobrou... até um Diamante! Esse ninguém tira da gente!'];
    return intro;
  }
  // v59: no Modo História o mesmo modo de batalha serve para o rival, a Equipe Eclipse e o Comandante Nox
  const sf = () => typeof Story !== 'undefined' && B.vil && B.vil.story ? Story.foe() : null;
  const foeName = () => sf() ? sf().name : NAMES;
  const foeShort = () => sf() ? sf().short : 'Eclipse';
  const foeSprite = () => sf() ? sf().spr : 'rocketgruntf';

  // ----- batalha (modo B.vil em batalha.js)
  async function fight(){
    if (V.busy) return; V.busy = true; V.fx = x();
    try {
      // v104: com conta, a luta só abre se o servidor responder; sem isso a vitória não valeria
      if (online()) { try { V.st = one(await Rank.rpc('pokehub_villain_start', ids())); } catch (e) { if (/sem viloes/.test(e.message)) { await load(); return 'A Equipe Eclipse já foi embora daqui.'; } console.warn('viloes', e.message); return 'Sem conexão com o servidor. A batalha não começou: tente de novo.'; } }
      await whenIdle();
      B.gym = null; B.league = null; B.duel = null; B.tower = null; B.vil = { round: round(), at: Date.now(), had: V.st ? V.st.total_wins : 0 };
      Gym.mode = 'villain'; Gym.tabs(); Gym.showBt();
      Music.blip(330, .1); setTimeout(() => Music.blip(260, .12), 120);
      newMatch();
      openVil();
    } finally { V.busy = false; }
  }
  function team(){ if (sf()) return Story.team(); const [list, lv] = TEAMS[Math.min(2, round() - 1)]; const L = list.slice(0, 5); if (!L.includes(list[list.length - 1])) L[4] = list[list.length - 1]; return { list: L, lv }; }
  async function win(run){
    if (online()) {   // v104: com conta, a luta só abre com o servidor avisado
      const left = 25500 - (Date.now() - run.at); if (left > 0) await new Promise(z => setTimeout(z, left));
      const q = await Market.report('pokehub_villain_win', {}, 3, run.maybe), r = q.r; run.maybe = q.maybe;
      if (!r) return { err: true, no: !!q.err.code };
      V.st = r;
      // a resposta de uma tentativa anterior se perdeu, mas a vitória já tinha valido
      return r.reason === 'sem_batalha' && q.maybe && r.total_wins > run.had ? { ...r, reason: null, won_round: r.wins_today, late: true } : r;
    }
    const d = lload(), rr = d.wins + 1, prize = [[150, 'great', 3], [250, 'ultra', 2], [400, 'revive', 1]][rr - 1] || [0];
    d.wins = rr; d.total = (d.total || 0) + 1; d.next = Date.now() + 90 * 60000; d.spot = (d.spot + 1 + Math.floor(Math.random() * 5)) % SPOTS.length; lsave(d);
    if (prize[0]) Market.credit(prize[0], null);
    V.st = fromLocal(d);
    return { reason: null, won_round: rr, got: [{ kind: 'coins', qty: prize[0] }], local: true };
  }
  const KIND = { coins: 'PokéMoedas', great: 'Great Balls', ultra: 'Ultra Balls', revive: 'Revive', diamonds: 'Diamante', poke: 'Poké Balls' };
  function prizeText(got){
    return (got || []).filter(g => g.qty > 0 || g.coins).map(g => g.qty > 0 ? `+${g.qty} ${KIND[g.kind] || g.kind}` : `+${g.coins} PokéMoedas (no lugar de ${KIND[g.kind] || g.kind}, a bolsa está cheia)`).join(' · ');
  }
  function end(won, box){
    if (sf()) return Story.end(won, box);
    const title = won ? 'A Equipe Eclipse foi derrotada!' : 'A Equipe Eclipse fugiu rindo...';
    const sub = won ? '"Não acredito! A Equipe Eclipse está decolando de novo!" O saco de coisas roubadas ficou para trás.' : 'Eles continuam no mesmo lugar do mapa. Cure-se e tente de novo!';
    box.innerHTML = `<div class="final"><h2 style="color:${won ? 'var(--good)' : 'var(--bad)'}">${title}</h2><span>${sub}</span>
      ${won ? '<div id="vilres" class="gymrew">Abrindo o saco...</div>' : ''}<span class="eggline" id="begg"></span><div class="fbtns"><button class="btn primary" id="vilmap">Voltar ao mapa</button></div></div>`;
    $('#vilmap').addEventListener('click', () => { B.vil = null; leaveVil('mapa'); });
    const run = { at: B.vil.at || 0, had: B.vil.had || 0 }, el = $('#vilres');
    const register = () => { el.textContent = 'Abrindo o saco...'; win(run).then(r => {
      if ($('#vilres') !== el) return;
      $('#vilmap').classList.toggle('primary', !r.err);
      if (r.err) {   // v107: a batalha continua aberta no servidor por 30 minutos
        el.innerHTML = `<span>${r.no ? 'O servidor não aceitou o resultado agora' : 'Sem conexão com o servidor'}: o prêmio ainda não foi registrado. <b>A batalha fica aberta por 30 minutos desde o começo.</b> Se você sair agora, vai precisar vencer o trio de novo.</span><button class="btn primary" id="vilretry">Tentar registrar de novo</button>`;
        $('#vilretry').addEventListener('click', register); return;
      }
      if (r.reason) { el.textContent = r.reason === 'rapido' ? 'Vitória rápida demais: o servidor não registrou esta batalha.' : 'Esta batalha não está mais aberta no servidor.'; return; }
      const coins = (r.got || []).reduce((a, g) => a + (g.kind === 'coins' ? g.qty : 0) + (g.coins || 0), 0), dia = (r.got || []).filter(g => g.kind === 'diamonds').reduce((a, g) => a + g.qty, 0);
      if (r.late) { Market.load(); if (typeof Gem !== 'undefined') Gem.refresh(); try { Safari.load(); Bag.load(); } catch (e) {} }
      else if (!r.local) { Market.credit(coins, r.coins); if (dia && typeof Gem !== 'undefined' && Gem.v != null) Gem.set(Gem.v + dia); try { Safari.load(); } catch (e) {} }
      el.innerHTML = `<b>ROUND ${r.won_round} DE 3 VENCIDO!</b><span>${r.late ? 'O prêmio já está na sua conta.' : esc(prizeText(r.got))}</span><span>${r.won_round >= 3 ? 'O trio sumiu por hoje. Amanhã eles voltam a aprontar!' : 'O trio volta a aparecer em outro ponto do mapa daqui a 90 minutos.'}</span>`;
      V.blast = -1; V.blastX = V.fx || x();
    }); };
    if (won) register();
    Music.fx(won ? 'catch' : 'escape');
  }
  // ao voltar para o mapa depois da vitória, o trio decola do lugar onde estava
  function onMap(){ if (V.blast === -1) V.blast = performance.now() + 900; }
  Rank.onProfile(() => { V.st = null; V.loaded = false; });
  return { load, draw, near, lines, fight, team, end, foeName, foeShort, foeSprite, onMap, present, get x(){ return x(); }, get st(){ return V.st; }, SPOTS, _v: V };
})();
