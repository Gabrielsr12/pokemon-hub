// ---------- v11 (2026-12-13): níveis e evolução dos Pokémon do PC (migração 0020)
// Nível: XP para ir do nível N ao N+1 = 4·N + 10. Evolução: de graça no nível da evolução ou pagando Doces
// (15 no 1º estágio, 30 no 2º). Tabela de evoluções no banco (pokehub_evolutions), lida uma vez.
const Evo = (() => {
  let map = null, p = null;
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const need = L => 4 * L + 10;
  const cost = st => st === 0 ? 15 : 30;
  function load(){
    if (map) return Promise.resolve(map);
    if (!online()) return Promise.reject(new Error('offline'));
    if (!p) p = Rank.api('pokehub_evolutions?select=from_id,to_id,min_level,stage&order=from_id.asc&limit=2000').then(rows => {
      map = new Map(); for (const r of rows || []) { if (!map.has(r.from_id)) map.set(r.from_id, []); map.get(r.from_id).push(r); } return map;
    }).catch(e => { p = null; throw e; });
    return p;
  }
  async function options(sp){ const m = await load(); return m.get(sp) || []; }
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
    try { opts = await options(c.species); } catch (e) { box.innerHTML = ''; say('Não foi possível ler as evoluções. Confira se a migração 0020 foi rodada.'); return false; }
    const candy = Safari.bag().candy || 0, L = c.level || 0;
    if (!opts.length) { box.innerHTML = `<button class="btn" data-a="cancel" style="grid-column:1/-1">Voltar</button>`; say(`${Safari.label(c)} não evolui mais.`); return true; }
    box.innerHTML = opts.map(o => {
      const nm = Safari.nameOf(o.to_id), cc = cost(o.stage), byLv = L >= o.min_level, img = (c.shiny && S.shiny[o.to_id]) || S.front[o.to_id] || '';
      return `<div class="evo-opt" style="grid-column:1/-1"><img src="${img}" alt=""><span><b>${esc(nm)}</b><small>Nível ${o.min_level} · ou ${cc} doces</small></span>
        <button class="btn${byLv ? ' primary' : ''}" data-a="evo" data-to="${o.to_id}" ${byLv ? '' : 'disabled'} title="${byLv ? 'Evoluir de graça' : `Precisa do nível ${o.min_level}`}">${byLv ? 'Evoluir' : `Nv. ${o.min_level}`}</button>
        <button class="btn" data-a="evo" data-to="${o.to_id}" data-candy="1" ${candy >= cc ? '' : 'disabled'} title="Você tem ${candy} doces">${cc} doces</button></div>`;
    }).join('') + `<button class="btn" data-a="cancel" style="grid-column:1/-1">Voltar</button>`;
    say(opts.length > 1 ? `${Safari.label(c)} pode evoluir de ${opts.length} jeitos. Escolha um. Você tem ${candy} doces.` : `Evoluir ${Safari.label(c)}? Você tem ${candy} doces.`);
    return true;
  }
  // pede ao banco e atualiza o PC
  async function evolve(c, to, candy){
    const r = await Rank.rpc('pokehub_evolve', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_catch: c.id, p_to: to, p_candy: !!candy });
    const x = Array.isArray(r) ? r[0] : r;
    Safari.setCandy(x.candy);
    Safari.patchCatch(c.id, { species: x.species });
    return x;
  }
  function why(e){
    const m = String(e && e.message || '');
    return /doces/.test(m) ? 'Doces insuficientes. Compre mais no Market.' : /nivel/.test(m) ? 'Este Pokémon ainda não tem o nível da evolução.'
      : /roupa/.test(m) ? 'Pokémon com roupa da PokéLuxo não evolui.' : /pokehub_evolve|function|404/.test(m) ? 'O servidor ainda não tem a evolução (falta a migração 0020).' : 'Não foi possível evoluir agora. Tente de novo.';
  }
  return { need, cost, load, options, lvHtml, panel, evolve, why };
})();
