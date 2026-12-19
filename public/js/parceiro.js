// ---------- v34 (2026-12-19): Parceiro que te segue (inspirado no Pikachu de Pokémon Yellow e no anime).
// Um Pokémon do PC passeia atrás do treinador no mapa, reage ao lugar (grama, lago, noite, chuva) e acha coisas no chão.
// Escolha no PC (botão "Passear"). Achados no servidor: migração 0030 (6 por dia, 1 por minuto, +3 de amizade cada).
const Partner = (() => {
  const P = { id: null, sid: null, shiny: false, friendship: 0, nick: null, img: null, box: null, x: null, vx: 0, face: 1, hop: 0,
              emo: null, emoT: 0, nextEmo: 4, today: 0, limit: 6, wait: 0, waitAt: 0, steps: 0, busy: false, loaded: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const lkey = () => 'pokehub-parceiro:' + (Rank.me && Rank.me.id || 'local');
  const today = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
  const FIND_STEPS = 30, H = 26;     // a cada 30 passos (16 px cada) tenta achar algo; altura do sprite no mapa
  const name = () => P.nick || (P.sid ? Safari.nameOf(P.sid) : '');

  // ----- sprite: recorta a parte opaca do sprite da Pokédex e guarda a base (pés)
  async function sprite(){
    P.img = null; P.box = null;
    if (!P.sid) return;
    let src = S.front[P.sid]; if (P.shiny) { try { const sh = await getShiny(); src = sh[P.sid] || src; } catch (e) {} }
    if (!src) return;
    const im = new Image(); im.src = src; try { await im.decode(); } catch (e) { return; }
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, im.width, im.height).data; let x0 = im.width, x1 = 0, y0 = im.height, y1 = 0;
    for (let y = 0; y < im.height; y++) for (let i = 0; i < im.width; i++) if (d[(y * im.width + i) * 4 + 3] > 30) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(H / h, 30 / w, 1);
    // versão já reduzida e espelhada (o sprite da Pokédex olha para a esquerda)
    const mk = flip => { const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k)); const g = o.getContext('2d'); g.imageSmoothingEnabled = false; if (flip) { g.translate(o.width, 0); g.scale(-1, 1); } g.drawImage(im, x0, y0, w, h, 0, 0, o.width, o.height); return o; };
    P.img = { left: mk(false), right: mk(true) };
  }
  function apply(r){
    if (!r) return;
    const changed = r.catch_id !== P.id || r.species !== P.sid || !!r.shiny !== P.shiny;
    P.id = r.catch_id ?? null; P.sid = r.species ?? null; P.shiny = !!r.shiny; P.friendship = r.friendship || 0; P.nick = r.nickname || null;
    if (r.finds_today != null) P.today = r.finds_today; if (r.limit) P.limit = r.limit;
    if (r.wait != null) { P.wait = r.wait; P.waitAt = performance.now(); }
    P.loaded = true;
    if (changed) sprite();
  }
  function lload(){ let d = null; try { d = JSON.parse(store.get(lkey()) || 'null'); } catch (e) {} d = d && typeof d === 'object' ? d : {}; if (d.day !== today()) { d.day = today(); d.n = 0; } return d; }
  const lsave = d => store.set(lkey(), JSON.stringify(d));
  async function load(){
    if (!Rank.me) return;
    if (online()) { try { apply(one(await Rank.rpc('pokehub_partner_state', ids()))); } catch (e) { console.warn('parceiro', e.message); } return; }
    const d = lload(), c = d.id != null && Safari.catches.find(k => k.id === d.id);
    apply(c ? { catch_id: c.id, species: c.species, shiny: c.shiny, friendship: c.friendship, nickname: c.nickname, finds_today: d.n, limit: 6 } : { catch_id: null, species: null });
  }
  // PC: escolher ou guardar o parceiro
  async function set(c){
    if (online()) { apply(one(await Rank.rpc('pokehub_partner_set', { ...ids(), p_catch: c ? c.id : null }))); }
    else { const d = lload(); d.id = c ? c.id : null; lsave(d); apply(c ? { catch_id: c.id, species: c.species, shiny: c.shiny, friendship: c.friendship, nickname: c.nickname, finds_today: d.n } : { catch_id: null, species: null }); }
    P.x = null;
  }
  const is = c => !!c && P.id != null && c.id === P.id;

  // ----- achados (chamado a cada passo do mapa)
  const REW = { coins: q => `${q} PokéMoedas`, oran: () => 'uma Oran Berry', sitrus: () => 'uma Sitrus Berry', poke: q => `${q} Poké Bolas`, great: () => 'uma Great Ball', candy: () => 'um doce' };
  async function step(pop){
    if (!P.sid || P.busy) return;
    if (++P.steps < FIND_STEPS) return;
    if (P.today >= P.limit) return;
    if (P.wait && performance.now() - P.waitAt < P.wait * 1000) return;
    P.steps = 0; P.busy = true; emote('!', 1.2); Music.blip(1320, .05);
    let r = null;
    try {
      if (online()) {
        r = one(await Rank.rpc('pokehub_partner_find', ids())); apply(r);
        if (r && !r.reason) {
          if (r.kind === 'coins' || (r.got && r.got.coins)) Market.credit(r.kind === 'coins' ? r.qty : r.got.coins, r.coins);
          if (r.kind !== 'coins') { try { Bag.load(); } catch (e) {} try { Safari.load(); } catch (e) {} }
        }
      } else {
        const d = lload(); if (d.n >= 6) { P.busy = false; return; }
        const q = 5 + Math.floor(Math.random() * 11); d.n++; lsave(d); Market.credit(q, null); P.today = d.n;
        r = { kind: 'coins', qty: q };
      }
    } catch (e) { console.warn('parceiro', e.message); }
    P.busy = false;
    if (r && !r.reason && r.kind) { setTimeout(() => { pop(`${name()} achou ${REW[r.kind](r.qty)} no chão! (${P.today}/${P.limit} hoje)`); Music.fx('item'); emote('♥', 1.6); }, 700); }
  }

  // ----- movimento e desenho (chamados pelo mapa)
  function emote(k, t){ P.emo = k; P.emoT = t; }
  function update(dt, s){
    if (!P.sid || !P.img) return;
    const behind = s.dir === 2 ? 24 : -24, tx = s.x + behind;
    if (P.x == null || Math.abs(P.x - s.x) > 160) P.x = tx;
    const d = tx - P.x, sp = Math.min(Math.abs(d) * 6, s.run ? 140 : 80);
    const mv = Math.sign(d) * Math.min(Math.abs(d), sp * dt); P.x += mv;
    const moving = Math.abs(mv) > .05;
    if (moving) { P.face = Math.sign(mv); P.hop += dt * 12; } else { P.hop = 0; P.face = Math.sign(s.x - P.x) || P.face; }
    P.moving = moving;
    if (P.emoT > 0) P.emoT -= dt;
    else if ((P.nextEmo -= dt) <= 0) {
      P.nextEmo = 7 + Math.random() * 6;
      const E = World.env, z = s.zone;
      const k = E.night > .6 ? 'z' : E.rain ? 'gota' : z === 'grass' ? '!' : z === 'lake' ? '~' : P.friendship >= 150 ? '♥' : Math.random() < .5 ? '♪' : '♥';
      emote(k, 1.8);
    }
  }
  function draw(l, cx, BY, wt){
    if (!P.sid || !P.img || P.x == null) return;
    const im = P.face > 0 ? P.img.right : P.img.left, X = Math.round(P.x - cx), hy = P.moving ? Math.round(Math.abs(Math.sin(P.hop)) * 3) : Math.round(Math.sin(wt * 2) * .6 + .4);
    l.fillStyle = 'rgba(0,0,0,.22)'; l.fillRect(X - Math.round(im.width * .35), BY - 1, Math.round(im.width * .7), 2);
    l.drawImage(im, X - (im.width >> 1), BY - im.height - hy);
    if (P.emoT > 0) bubble(l, X, BY - im.height - hy - 4, P.emo, wt);
  }
  // balão com ícone em pixels
  function bubble(l, x, y, k, wt){
    const bx = x - 6, by = y - 12;
    l.fillStyle = '#1a1a1a'; l.fillRect(bx, by, 13, 11); l.fillRect(x - 1, by + 11, 3, 2);
    l.fillStyle = '#fff'; l.fillRect(bx + 1, by + 1, 11, 9); l.fillRect(x, by + 10, 1, 2);
    const px = (a, b, w = 1, h = 1) => l.fillRect(bx + a, by + b, w, h);
    if (k === '♥') { l.fillStyle = '#ef4a3f'; px(3, 3, 2, 1); px(7, 3, 2, 1); px(2, 4, 8, 2); px(3, 6, 6, 1); px(4, 7, 4, 1); px(5, 8, 2, 1); }
    else if (k === '!') { l.fillStyle = '#e0a81c'; px(5, 2, 2, 5); px(5, 8, 2, 1); }
    else if (k === '♪') { l.fillStyle = '#2a6fd0'; px(7, 2, 1, 5); px(8, 2, 2, 1); px(4, 6, 4, 2); }
    else if (k === 'z') { l.fillStyle = '#5a5ad0'; const o = Math.round(Math.sin(wt * 3)); px(3, 3 + o, 4, 1); px(5, 4 + o, 1, 1); px(4, 5 + o, 1, 1); px(3, 6 + o, 4, 1); px(8, 2, 2, 1); px(9, 3, 1, 1); px(8, 4, 2, 1); }
    else if (k === 'gota') { l.fillStyle = '#2a8de0'; px(5, 2, 2, 1); px(4, 3, 4, 2); px(3, 5, 6, 2); px(4, 7, 4, 1); }
    else if (k === '~') { l.fillStyle = '#2a8de0'; px(2, 4, 2, 1); px(4, 5, 2, 1); px(6, 4, 2, 1); px(8, 5, 2, 1); px(2, 7, 2, 1); px(4, 8, 2, 1); px(6, 7, 2, 1); px(8, 8, 2, 1); }
  }
  // falar com o parceiro (tocar nele ou apertar Enter perto dele)
  function talk(zone){
    if (!P.sid) return null;
    const n = name(), E = World.env, f = P.friendship;
    const lines = f >= 220 ? [`${n} não sai do seu lado. Vocês são inseparáveis!`] : f >= 120 ? [`${n} parece muito feliz de passear com você.`] : [`${n} olha tudo em volta, curioso.`];
    if (E.night > .6) lines.push(`${n} está com sono... mas não quer ir embora.`);
    if (E.rain) lines.push(`${n} sacode a chuva do corpo.`);
    if (zone === 'grass') lines.push(`${n} fareja a grama alta. Tem Pokémon por perto!`);
    if (zone === 'lake') lines.push(`${n} olha para o lago. Será que tem algo lá no fundo?`);
    lines.push(P.today >= P.limit ? `${n} já achou tudo o que dava hoje (${P.limit}/${P.limit}).` : `${n} já achou ${P.today} de ${P.limit} coisas hoje. Continue andando!`);
    emote('♥', 1.6); Music.fx('heart');
    return lines;
  }
  Rank.onProfile(() => { P.id = P.sid = null; P.img = null; P.loaded = false; P.x = null; });
  return { load, set, is, step, update, draw, talk, get x(){ return P.x; }, get on(){ return !!P.sid; }, get id(){ return P.id; }, get name(){ return name(); }, _p: P };
})();
