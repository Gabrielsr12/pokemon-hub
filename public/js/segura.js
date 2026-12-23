// ---------- v83 (2026-12-22): itens que cada Pokémon segura na batalha, comprados com PokéMoedas (migração 0056).
// Valem com o time registrado: duelo contra amigos (dos dois lados), treino, Torre e capítulo 3 da história. O item nunca gasta:
// o que é usado na luta volta na luta seguinte. Quem escolhe não precisa pesquisar: a janela põe na frente os itens que mais
// aumentam as vitórias daquele Pokémon, com as mesmas contas do Guia do Time. Prefixo de CSS: sg-.
// 1ª parte: regras (contas puras em calc, usadas por habilidades.js, pelo Guia e pelo Raio X). 2ª parte: telas.
const Held = (() => {
  const TYPE = { 'silk-scarf': 'normal', charcoal: 'fire', 'mystic-water': 'water', magnet: 'electric', 'miracle-seed': 'grass', 'never-melt-ice': 'ice', 'black-belt': 'fighting',
    'poison-barb': 'poison', 'soft-sand': 'ground', 'sharp-beak': 'flying', 'twisted-spoon': 'psychic', 'silver-powder': 'bug', 'hard-stone': 'rock', 'spell-tag': 'ghost',
    'dragon-fang': 'dragon', 'black-glasses': 'dark', 'metal-coat': 'steel', 'fairy-feather': 'fairy' };
  const LOCK = 'Só deixa repetir o primeiro golpe usado, até trocar de Pokémon ou o golpe não funcionar.';
  const L = {
    leftovers: ['Sobras', 'Recupera 1/16 dos PS no fim de cada turno.'],
    'focus-sash': ['Faixa de Foco', 'Com os PS cheios, aguenta com 1 PS um golpe que derrubaria. Uma vez por luta.'],
    'life-orb': ['Orbe da Vida', 'Golpes 30% mais fortes, mas perde 1/10 dos PS a cada ataque.'],
    'choice-band': ['Faixa da Escolha', 'Ataque 50% maior. ' + LOCK],
    'choice-specs': ['Óculos da Escolha', 'At. Esp. 50% maior. ' + LOCK],
    'choice-scarf': ['Cachecol da Escolha', 'Velocidade 50% maior. ' + LOCK],
    'assault-vest': ['Colete Tático', 'Def. Esp. 50% maior, mas não pode usar golpes de estado.'],
    'rocky-helmet': ['Capacete Rochoso', 'Quem encosta nele para atacar perde 1/6 dos PS.'],
    'expert-belt': ['Cinto de Mestre', 'Golpes super efetivos ficam 20% mais fortes.'],
    'weakness-policy': ['Seguro-Fraqueza', 'Ao levar um golpe super efetivo, sobe muito o Ataque e o At. Esp. Uma vez por luta.'],
    'shell-bell': ['Sino de Concha', 'Recupera 1/8 do dano que causa.'],
    'scope-lens': ['Lente de Mira', 'Críticos saem mais vezes.'],
    'quick-claw': ['Garra Rápida', '20% de chance de atacar primeiro.'],
    'bright-powder': ['Pó Brilhante', 'Os golpes do rival erram 10% mais.'],
    'kings-rock': ['Pedra do Rei', '10% de chance de o rival recuar quando ele ataca primeiro.'],
    'air-balloon': ['Balão de Ar', 'Golpes de Terra não pegam até ele levar um golpe de outro tipo.'],
    'lum-berry': ['Lum Berry', 'Cura paralisia, sono, veneno, queimadura, gelo ou confusão na hora. Uma vez por luta.'],
    'muscle-band': ['Faixa Muscular', 'Golpes físicos 10% mais fortes.'],
    'wise-glasses': ['Óculos Sábios', 'Golpes especiais 10% mais fortes.'],
    'silk-scarf': ['Cachecol de Seda'], charcoal: ['Carvão'], 'mystic-water': ['Água Mística'], magnet: ['Ímã'], 'miracle-seed': ['Semente Milagrosa'], 'never-melt-ice': ['Gelo Eterno'],
    'black-belt': ['Faixa Preta'], 'poison-barb': ['Espinho Venenoso'], 'soft-sand': ['Areia Macia'], 'sharp-beak': ['Bico Afiado'], 'twisted-spoon': ['Colher Torta'], 'silver-powder': ['Pó Prateado'],
    'hard-stone': ['Pedra Dura'], 'spell-tag': ['Talismã'], 'dragon-fang': ['Presa de Dragão'], 'black-glasses': ['Óculos Escuros'], 'metal-coat': ['Revestimento Metálico'], 'fairy-feather': ['Pena de Fada'] };
  const KEYS = Object.keys(L);
  const name = k => L[k] ? L[k][0] : '';
  const text = k => !L[k] ? '' : TYPE[k] ? `Golpes do tipo ${TYPE_PT[TYPE[k]] || TYPE[k]} 20% mais fortes.` : L[k][1];
  const icon = (k, cls = 'sg-ico') => L[k] ? `<img class="${cls}" src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${k}.png" alt="" width="30" height="30" decoding="async" loading="lazy">` : '';
  const choice = f => !!(f && f.it && f.it.startsWith('choice-'));

  // ----- contas de dano: x é o resultado de Hab.calc (multiplicadores)
  function calc(a, d, m, x, ph){
    const i = m.id || m.max ? a.it : '', D = d.it;
    if (i === 'life-orb') x.fin *= 1.3;
    else if (i === 'choice-band') { if (ph && !a.dmax) x.atk *= 1.5; } else if (i === 'choice-specs') { if (!ph && !a.dmax) x.atk *= 1.5; }
    else if (i === 'muscle-band') { if (ph) x.pow *= 1.1; } else if (i === 'wise-glasses') { if (!ph) x.pow *= 1.1; }
    else if (i === 'expert-belt') { if (x.e > 1) x.fin *= 1.2; } else if (i === 'scope-lens') x.crit++;
    else if (i && TYPE[i] === x.t) x.pow *= 1.2;
    if (D === 'assault-vest' && !ph) x.def *= 1.5;
  }

  // ----- na batalha (chamado por batalha.js e habilidades.js)
  const tell = (f, t, k, ms = 900) => { Hab.pop(f, k, name(k)); return note(t, `<span class="sg-l">${esc(name(k))}</span> ${esc(t)}`, ms); };
  async function after(a, d, m, r, x, total, first){
    if (!(total > 0)) return;
    if (d.hp > 0 && d.it === 'air-balloon') { d.it = ''; await tell(d, `O balão de ${d.name} estourou!`, 'air-balloon', 700); }
    if (d.hp > 0 && d.it === 'weakness-policy' && r.e > 1) { d.it = ''; await tell(d, `${d.name} transformou a fraqueza em força!`, 'weakness-policy', 600); await stats(d, [[2, 2], [4, 2]]); }
    if (d.hp > 0 && a.it === 'kings-rock' && first && !d.dmax && x.D !== 'innerfocus' && Math.random() < .1) d.flinch = true;
    if (d.it === 'rocky-helmet' && x.touch && a.hp > 0 && !Hab.safe(a)) { Hab.pop(d, 'x', name('rocky-helmet')); await hurt(a, a.max / 6, 'se machucou no Capacete Rochoso!'); }
    if (a.hp > 0 && a.it === 'shell-bell' && a.hp < a.max) { Hab.pop(a, 'x', name('shell-bell')); await heal(a, total / 8, 'recuperou PS com o Sino de Concha'); }
    if (a.hp > 0 && a.it === 'life-orb' && !Hab.safe(a) && !(x.A === 'sheerforce' && !x.sec)) await hurt(a, a.max / 10, 'perdeu PS para o Orbe da Vida!');
  }
  async function turn(f){ if (f.it === 'leftovers' && f.hp > 0 && f.hp < f.max) await heal(f, f.max / 16, 'recuperou PS com as Sobras'); }
  async function cure(f){
    if (f.it !== 'lum-berry' || f.hp <= 0 || !(f.status || f.conf)) return false;
    f.it = ''; f.status = null; f.sleep = 0; f.toxN = 0; f.conf = 0; await tell(f, `${f.name} comeu a Lum Berry e se curou!`, 'lum-berry'); return true;
  }

  // ---------- quem segura o quê no PC
  const H = { map: new Map(), p: null, who: null, busy: false, armed: null, cid: null, all: false, run: 0, rank: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmt = n => Number(n).toLocaleString('pt-BR');
  const of = cid => H.map.get(+cid) || '';
  function load(force){
    if (!online()) return Promise.resolve();
    if (force || H.who !== Rank.me.id) H.p = null;
    if (!H.p) { H.who = Rank.me.id; H.p = Rank.api(`pokehub_catches?select=id,held&profile_id=eq.${Rank.me.id}&held=not.is.null&limit=1000`).then(l => { H.map = new Map((l || []).filter(x => x.held).map(x => [x.id, x.held])); }).catch(e => { console.warn('itens de segurar', e.message); H.p = null; }); }
    return H.p;
  }
  async function give(cid, k){
    const r = one(await Rank.rpc('pokehub_held_set', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_catch: cid, p_item: k || null }));
    if (k) H.map.set(cid, k); else H.map.delete(cid);
    TMV.clear(); EvoItems.set(r);
    document.dispatchEvent(new CustomEvent('pokehub-held', { detail: { id: cid, item: k || '' } }));
  }

  // ---------- qual item é o melhor: vitórias 1 contra 1 com cada um, contra os oponentes do Guia
  async function rank(f, live = () => true){
    const mine = new Set(f.m.filter(m => m.c !== 'status').map(m => m.t)), st = f.m.some(m => m.c === 'status'), T = Guide.data;
    const run = it => GuideCalc.mean(GuideCalc.row(S.dict.chart, { id: f.id, t: f.t, s: f.s, m: f.m, ab: f.ab, it }, T.pool));
    const base = run(''), out = []; let t = performance.now();
    for (const k of KEYS) {
      if (TYPE[k] && !mine.has(TYPE[k])) { out.push({ k, d: 0, v: 0 }); continue; }
      // travar num golpe só (e perder o golpe de estado) custa um pouco numa luta de verdade
      const v = run(k) - base; out.push({ k, v, d: v - (k.startsWith('choice-') ? .03 : k === 'assault-vest' && st ? .02 : 0) });
      if (performance.now() - t > 24) { await new Promise(r => setTimeout(r)); if (!live()) return null; t = performance.now(); }
    }
    return out.sort((a, b) => b.d - a.d);
  }
  const gain = d => d >= .005 ? `<span class="sg-up">+${Math.round(d * 100)} vitórias em 100</span>` : '';

  // ---------- janela: escolher o item de um Pokémon do PC
  function row(x, i){
    const k = x.k, c = EvoItems.cat && EvoItems.cat.get(k), have = EvoItems.count(k), on = of(H.cid) === k, poor = c && (Market.coins ?? 0) < c.price, arm = H.armed === k;
    const bt = on ? '<button class="btn" type="button" data-sg="off">Guardar</button>' : have ? `<button class="btn primary" type="button" data-sg="give:${k}" ${H.busy ? 'disabled' : ''}>Dar este item</button>`
      : c ? `<button class="btn${arm ? ' primary armed' : ''}" type="button" data-sg="buy:${k}" ${H.busy || poor ? 'disabled' : ''}>${arm ? 'Confirmar compra' : `Comprar <i class="coin" aria-hidden="true"></i>${fmt(c.price)}`}</button>` : '';
    return `<div class="sg-row${on ? ' on' : ''}">${icon(k)}<div class="sg-tx"><b>${esc(name(k))}</b>${i < 3 && x.d >= .005 ? `<i class="sg-best">${i === 0 ? 'O melhor para ele' : 'Muito bom'}</i>` : ''}${gain(x.d)}<small>${esc(text(k))}</small>${have && !on ? `<small class="sg-have">Você tem ${have} na bolsa.</small>` : ''}</div>${bt}</div>`;
  }
  function draw(msg){
    if (!Pop.el || Pop.el.id !== 'segura') return;
    const c = Safari.catches.find(x => x.id === H.cid), l = H.rank, cur = of(H.cid), n = esc(Safari.label(c)), el = Pop.el.querySelector('.rwin'), card = Pop.el.querySelector('.rwcard'), top = card.scrollTop;
    const own = l.filter((x, i) => i >= 4 && (EvoItems.count(x.k) || x.k === cur)), rest = l.filter((x, i) => i >= 4 && !own.includes(x));
    el.innerHTML = `<h2 class="rw-h">ITEM PARA SEGURAR</h2>
      <div class="sg-top"><img src="${catchSprite(c)}" alt=""><div><b>${n}</b><span>${cur ? `Segura: ${icon(cur)} <b>${esc(name(cur))}</b>` : 'Ainda não segura nenhum item.'}</span><small>Você tem <i class="coin" aria-hidden="true"></i> ${fmt(Market.coins ?? 0)}. O item nunca gasta: ele volta em toda luta.</small></div></div>
      <p class="sg-msg" role="status">${msg || ''}</p>
      <h3 class="sg-h">OS MELHORES PARA ${n.toUpperCase()}</h3><div class="sg-list">${l.slice(0, 4).map(row).join('')}</div>
      ${own.length ? `<h3 class="sg-h">OUTROS QUE VOCÊ JÁ TEM</h3><div class="sg-list">${own.map(x => row(x, 9)).join('')}</div>` : ''}
      <details class="sg-all" ${H.all ? 'open' : ''}><summary>Ver os outros ${rest.length} itens</summary><div class="sg-list">${rest.map(x => row(x, 9)).join('')}</div></details>
      <p class="sg-note">A conta compara as lutas 1 contra 1 dele, com e sem o item, contra as formas finais do jogo. Itens que prendem num golpe só ou impedem golpes de estado já contam com um desconto. Vale no duelo contra amigos (atacando e defendendo), no treino, na Torre e no capítulo 3 da história.</p>`;
    card.scrollTop = top; el.querySelector('.sg-all').addEventListener('toggle', e => { H.all = e.target.open; });
  }
  async function open(cid){
    if (!online()) return; const me = ++H.run; H.cid = +cid; H.armed = null; H.busy = false; H.all = false; H.rank = null;
    Pop.open('segura', '<h2 class="rw-h">ITEM PARA SEGURAR</h2><p class="rw-sub">Procurando o melhor item para ele...</p>', 'Item para segurar');
    const live = () => me === H.run && Pop.el && Pop.el.id === 'segura';
    const fail = t => { if (live()) Pop.el.querySelector('.rwin').innerHTML = `<h2 class="rw-h">ITEM PARA SEGURAR</h2><p class="rw-sub">${t}</p>`; };
    try {
      await Promise.all([Guide.load(), EvoItems.load(), load(), Safari.loaded ? 0 : Safari.load()]); if (!live()) return;
      if (!EvoItems.cat || !EvoItems.cat.has('leftovers')) return fail('Os itens ainda não chegaram no servidor. Tente mais tarde.');
      const c = Safari.catches.find(x => x.id === H.cid); if (!c || !Guide.data.d.sp[c.species]) return fail('Esse Pokémon não está mais no seu PC.');
      const l = await rank(Guide._.now(c), live); if (!l || !live()) return; H.rank = l; draw();
    } catch (e) { console.warn('segura', e.message); fail('Não foi possível abrir os itens agora. Confira a internet e tente de novo.'); }
  }
  document.addEventListener('click', async e => {
    const o = e.target.closest('[data-held]'); if (o) { Music.blip(880, .05); open(o.dataset.held); return; }
    const b = e.target.closest('#segura [data-sg]'); if (!b || b.disabled || H.busy) return;
    const [act, k] = b.dataset.sg.split(':'), n = Safari.label(Safari.catches.find(x => x.id === H.cid));
    if (act === 'buy' && H.armed !== k) { H.armed = k; Music.blip(520, .05); draw(`Comprar ${name(k)} e dar para ${esc(n)}? Toque em Confirmar compra.`); return; }
    H.busy = true; H.armed = null; draw('Guardando...'); let msg, bought = false;
    try {
      if (act === 'buy') { EvoItems.set(one(await Rank.rpc('pokehub_item_buy', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_item: k, p_qty: 1 }))); bought = true; }
      await give(H.cid, act === 'off' ? null : k); Music.fx('item'); msg = act === 'off' ? 'O item voltou para a sua bolsa.' : `${esc(n)} agora segura ${name(k)}!`;
    } catch (err) {
      const m = String(err.message || ''); Music.fx('nope');
      msg = bought ? `Você comprou ${name(k)}, mas não deu para entregar agora. Ele está na sua bolsa: toque em Dar este item.` : /moedas/.test(m) ? 'PokéMoedas insuficientes.' : /sem item/.test(m) ? 'Esse item não está mais na sua bolsa.' : /nao encontrado/.test(m) ? 'Esse Pokémon não está mais no seu PC.' : act === 'buy' ? await Market.unsure(err, EvoItems.load) : 'Sem conexão com o servidor. Tente de novo.';
    }
    H.busy = false; draw(msg);
  });
  // botão com o item atual (Meu Time e PC)
  const slot = cid => { const k = of(cid); return `<button class="sg-slot${k ? '' : ' none'}" type="button" data-held="${cid}">${k ? `${icon(k)}<span><b>${esc(name(k))}</b><small>${esc(text(k))}</small></span>` : '<span><b>Sem item</b><small>Toque para ver o melhor item para ele.</small></span>'}</button>`; };

  return { KEYS, TYPE, name, text, icon, choice, calc, tell, after, turn, cure, load, of, give, rank, open, slot, gain };
})();
