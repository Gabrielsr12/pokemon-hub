// ---------- v11 (2026-12-13): níveis e evolução dos Pokémon do PC (migração 0020)
// Nível: XP para ir do nível N ao N+1 = 4·N + 10.
// v31 (0028): a evolução agora é como nos jogos: chegando ao nível (de graça), com pedra de evolução (gasta a pedra)
// ou por troca com outro jogador (o Cabo de Ligação também serve). Doces não evoluem mais.
const Evo = (() => {
  let map = null, rows = [], p = null;
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const need = L => 4 * L + 10;
  function load(){
    if (map) return Promise.resolve(map);
    if (!online()) return Promise.reject(new Error('offline'));
    const q = cols => Rank.api(`pokehub_evolutions?select=${cols}&order=from_id.asc&limit=2000`);
    if (!p) p = q('from_id,to_id,min_level,stage,method,item').catch(() => q('from_id,to_id,min_level,stage')).then(r => {
      rows = (r || []).map(x => ({ ...x, method: x.method || 'level' }));
      map = new Map(); for (const x of rows) { if (!map.has(x.from_id)) map.set(x.from_id, []); map.get(x.from_id).push(x); } return map;
    }).catch(e => { p = null; throw e; });
    return p;
  }
  async function options(sp){ const m = await load(); return m.get(sp) || []; }
  const byItem = code => rows.filter(x => x.method === 'stone' && x.item === code);
  // pode evoluir por nível agora? (para o selo no PC)
  const ready = c => !!(map && c.level != null && !c.form && (map.get(c.species) || []).some(o => o.method === 'level' && c.level >= o.min_level));
  // nível e barra de XP (sem a migração 0020 o PC não tem nível: mostra nada)
  function lvHtml(c){
    if (c.level == null) return '';
    const L = c.level, pct = L >= 100 ? 100 : Math.round((c.xp || 0) / need(L) * 100);
    return `<div class="pc-lv"><b>NV. ${L}</b><span class="pc-xp" title="${L >= 100 ? 'Nível máximo' : `${c.xp || 0} de ${need(L)} XP para o nível ${L + 1}`}"><i style="width:${pct}%"></i></span><small>${L >= 100 ? 'MÁX.' : `${c.xp || 0}/${need(L)} XP`}</small></div>`;
  }
  // painel de evolução dentro do PC
  async function panel(c, box, say){
    if (!online()) { say('A evolução precisa do servidor online.'); return; }
    if (c.form) { say('Pokémon com roupa da PokéLuxo não evolui.'); return; }
    box.innerHTML = '<p class="pc-msg" style="grid-column:1/-1">Procurando evoluções...</p>';
    let opts;
    try { [opts] = await Promise.all([options(c.species), EvoItems.load()]); } catch (e) { box.innerHTML = ''; say('Não foi possível ler as evoluções. Confira se as migrações 0020 e 0028 foram rodadas.'); return false; }
    const L = c.level || 0;
    if (!opts.length) { box.innerHTML = `<button class="btn" data-a="cancel" style="grid-column:1/-1">Voltar</button>`; say(`${Safari.label(c)} não evolui mais.`); return true; }
    box.innerHTML = opts.map(o => {
      const nm = Safari.nameOf(o.to_id), img = (c.shiny && S.shiny[o.to_id]) || S.front[o.to_id] || '';
      let how, btns;
      if (o.method === 'stone') {
        const n = EvoItems.count(o.item), st = EvoItems.STONES[o.item] || o.item;
        how = `<span class="evo-how">${EvoItems.icon(o.item)}${esc(st)} · você tem ${n}</span>`;
        btns = n ? `<button class="btn primary" data-a="evo" data-to="${o.to_id}" data-item="${o.item}">Usar pedra</button>` : `<a class="btn" href="#market">Comprar</a>`;
      } else if (o.method === 'trade') {
        const n = EvoItems.count('linking-cord');
        how = `<span class="evo-how">Evolui quando é trocado com outro jogador${n ? ` · ou com o Cabo de Ligação (${n})` : ''}</span>`;
        btns = `<button class="btn${n ? '' : ' primary'}" data-a="trade">Trocar</button>` + (n ? `<button class="btn primary" data-a="evo" data-to="${o.to_id}" data-item="linking-cord">Usar cabo</button>` : '');
      } else {
        const ok = L >= o.min_level;
        how = `<span class="evo-how">Nível ${o.min_level}${ok ? ' · pronto!' : ` · faltam ${o.min_level - L} níveis`}</span>`;
        btns = `<button class="btn${ok ? ' primary' : ''}" data-a="evo" data-to="${o.to_id}" ${ok ? '' : 'disabled'}>${ok ? 'Evoluir' : `Nv. ${o.min_level}`}</button>`;
      }
      return `<div class="evo-opt" style="grid-column:1/-1"><img src="${img}" alt=""><span><b>${esc(nm)}</b>${how}</span><span class="evo-btns">${btns}</span></div>`;
    }).join('') + `<button class="btn" data-a="cancel" style="grid-column:1/-1">Voltar</button>`;
    say(opts.length > 1 ? `${Safari.label(c)} pode evoluir de ${opts.length} jeitos. Escolha um.` : `Como ${Safari.label(c)} evolui:`);
    return true;
  }
  // pede ao banco e atualiza o PC
  async function evolve(c, to, item){
    const r = await Rank.rpc('pokehub_evolve', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_catch: c.id, p_to: to, p_item: item || null });
    const x = Array.isArray(r) ? r[0] : r;
    EvoItems.set(x);
    Safari.patchCatch(c.id, { species: x.species });
    return x;
  }
  function why(e){
    const m = String(e && e.message || '');
    return /sem pedra/.test(m) ? 'Você não tem essa pedra. Compre no Market.' : /sem cabo/.test(m) ? 'Você não tem o Cabo de Ligação.' : /so por troca/.test(m) ? 'Esse Pokémon só evolui numa troca com outro jogador.'
      : /nivel/.test(m) ? 'Este Pokémon ainda não tem o nível da evolução.'
      : /roupa/.test(m) ? 'Pokémon com roupa da PokéLuxo não evolui.' : /pokehub_evolve|function|404/.test(m) ? 'O servidor ainda não tem a evolução nova (falta a migração 0028).' : 'Não foi possível evoluir agora. Tente de novo.';
  }
  return { need, load, options, byItem, ready, lvHtml, panel, evolve, why };
})();
