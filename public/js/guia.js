// ---------- v80 (2026-12-22): Guia do Time (#guia, #guia-<número>). Pedido do Gabriel: montar a melhor equipe sem pesquisar.
// Buscar: digite um Pokémon e veja a melhor versão dele nas regras do POKE HUB (evolução mais forte, status com IV 31, os 4 melhores
// golpes entre os naturais e as MTs/MOs, habilidade, fraquezas, passos para chegar lá e um time em volta dele).
// Meu melhor time: os 5 do PC que mais se completam, prontos para registrar. Mais fortes: a lista geral.
// Dados em data/guia.json (scripts/guia-dados.mjs) e contas em guia-calc.js. Sem migração.
const Guide = (() => {
  const T = { d: null, p: null, tab: 'find', id: null, q: '', from: null, form: 0, rtype: '', rleg: true, rmine: false, tleg: false, pool: null, rank: null, busy: 0 };
  const box = () => $('#gtbody');
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const nm = id => (S.byId.get(id) || [0, '#' + id])[1];
  const legend = id => /[LM]/.test((S.byId.get(id) || [])[6] || '');
  const mv = id => ({ id, ...S.dict.moves[id] });
  const pct = v => (v < 1 ? Math.min(99, Math.round(v * 100)) : 100) + '%';
  const fmt = n => Number(n).toLocaleString('pt-BR');
  const spr = (id, cls = '') => `<img class="gt-spr ${cls}" src="${S.front[id] || ''}" alt="" loading="lazy">`;
  const names = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];

  function load(){
    if (!T.p) T.p = Promise.all([lazy('data/guia.json'), Golpe.load(), Hab.load()]).then(([d]) => {
      T.d = d;
      d.next = new Map(); d.prev = new Map();
      for (const [a, b, how] of d.evo) { if (!d.next.has(a)) d.next.set(a, []); d.next.get(a).push([b, how]); if (!d.prev.has(b)) d.prev.set(b, [a, how]); }
      d.tm = new Map(d.tms.map(([code, move, price]) => [move, { code, price }]));
      T.rank = Object.keys(d.sp).map(Number).sort((a, b) => d.sp[b][2] - d.sp[a][2] || a - b);
      T.pos = new Map(T.rank.map((id, i) => [id, i + 1]));
      T.pool = d.finals.map(id => ideal(id));
    }).catch(e => { T.p = null; throw e; });
    return T.p;
  }
  // a melhor versão da espécie: IV 31 em tudo e os 4 melhores golpes
  const ideal = id => { const r = S.byId.get(id); return { id, t: r[3], s: GuideCalc.stats(r[4]), m: T.d.sp[id][1].map(mv), ab: Hab.of(id) }; };
  // um Pokémon do PC como ele está hoje: IVs dele e os golpes que ele tem
  const now = c => { const r = S.byId.get(c.species); return { id: c.species, c, t: r[3], s: GuideCalc.stats(r[4], IV.ofCatch(c.id)), m: applyMoves(T.d.sp[c.species][0], c.moves).map(mv), ab: Hab.of(c.species), it: Held.of(c.id) }; };
  // resultado contra os 568 oponentes, guardado; warm() faz as contas aos poucos para a tela não travar no celular
  const rowCache = new Map();
  const row = f => { const k = f.id + ':' + (f.c ? f.c.id : '') + ':' + (f.it || '') + ':' + f.m.map(m => m.id).join(); let r = rowCache.get(k); if (!r) rowCache.set(k, r = GuideCalc.row(S.dict.chart, f, T.pool)); return r; };
  async function warm(list, run){ let t = performance.now(); for (const f of list) { row(f); if (performance.now() - t > 24) { await new Promise(r => setTimeout(r)); if (run !== T.busy) return; t = performance.now(); } } }

  // ----- família: raiz, caminho e a forma final mais forte
  const root = id => { while (T.d.prev.has(id)) id = T.d.prev.get(id)[0]; return id; };
  function strongest(id){
    const go = x => { const n = T.d.next.get(x); return n ? n.flatMap(([b]) => go(b)) : [x]; };
    return go(id).sort((a, b) => T.d.sp[b][2] - T.d.sp[a][2])[0];
  }
  const path = id => { const out = [[id, null]]; while (T.d.prev.has(id)) { const [a, how] = T.d.prev.get(id); out[0][1] = how; out.unshift([a, null]); id = a; } return out; };
  const how = h => typeof h === 'number' ? `nível ${h}` : h === 'trade' ? 'troca ou Cabo de Ligação' : (EvoItems.STONES[h] || h);

  // ----- busca
  function hits(){
    const q = norm(T.q.trim()); if (!q) return [];
    if (/^\d+$/.test(q)) return T.rank.filter(id => String(id).startsWith(q)).sort((a, b) => a - b).slice(0, 8);
    return T.rank.map(id => [id, norm(nm(id))]).filter(x => x[1].includes(q)).sort((a, b) => (b[1].startsWith(q) - a[1].startsWith(q)) || T.pos.get(a[0]) - T.pos.get(b[0])).slice(0, 8).map(x => x[0]);
  }
  function drawHits(){
    const el = $('#gthits'); if (!el) return;
    const l = hits(); el.hidden = !T.q.trim();
    el.innerHTML = l.length ? l.map(id => `<button type="button" data-gt="pick:${id}">${spr(id)}<b>${esc(nm(id))}</b><small>${S.byId.get(id)[3].map(t => TYPE_PT[t] || t).join(' e ')}</small></button>`).join('') : '<p>Nenhum Pokémon com esse nome.</p>';
  }

  // ----- a ficha com a melhor versão
  // os seus dessa família, o mais indicado primeiro: conta os IVs e desconta 30 por evolução que ainda falta
  const mine = id => { const fam = path(id).map(x => x[0]), v = c => IV.sum(IV.ofCatch(c.id)) - 30 * (fam.length - 1 - fam.indexOf(c.species));
    return Safari.catches.filter(c => fam.includes(c.species) && !(c.form && c.species !== id)).sort((a, b) => v(b) - v(a)); };
  const tmName = code => (code.startsWith('hm') ? 'MO' : 'MT') + code.slice(2);
  function plan(id, cur){
    // o que falta ensinar: os golpes bons que ele não tem, no lugar dos que sobram
    const best = T.d.sp[id][1], spare = cur.filter(m => !best.includes(m));
    return best.filter(m => !cur.includes(m)).map((m, i) => ({ m, old: spare[i] || null, tm: T.d.tm.get(m) || null }));
  }
  function moveCard(m, learn){
    const x = mv(m), tm = learn && learn.tm, d = Golpe.desc(x), have = tm ? EvoItems.count(tm.code) : 0;
    return `<div class="gt-mv" style="--mt:${tcol(x.t)}"><div class="gt-mvh"><b>${esc(x.n)}</b>${typeTag(x.t)}</div>
      <small>${x.c === 'status' ? 'Golpe de estado' : `${x.p ? 'Poder ' + x.p : 'Dano fixo'} · ${x.c === 'physical' ? 'Físico' : 'Especial'}`} · Precisão ${x.a != null ? x.a + '%' : 'sempre acerta'}${d ? '<br>' + esc(d) : ''}</small>
      ${tm ? `<span class="gt-tag tm">${tmName(tm.code)} · ${have ? 'na sua bolsa' : `<i class="coin" aria-hidden="true"></i>${fmt(tm.price)}`}</span>` : '<span class="gt-tag">Ele já aprende sozinho</span>'}</div>`;
  }
  function detail(id){
    const d = T.d, r = S.byId.get(id), sp = d.sp[id], line = path(id), own = mine(id), top = own[0] || null;
    const megas = megasOf(id), mg = T.form ? megas[T.form - 1] : null, shown = mg || r;
    const st = GuideCalc.stats(shown[4]); st[0] = GuideCalc.stats(r[4])[0];
    const mst = top ? GuideCalc.stats(shown[4], IV.ofCatch(top.id)) : null; if (mst) mst[0] = GuideCalc.stats(r[4], IV.ofCatch(top.id))[0];
    const same = top && top.species === id;
    const need = plan(id, same ? applyMoves(sp[0], top.moves) : sp[0]), learnBy = new Map(plan(id, sp[0]).map(x => [x.m, x]));
    const cost = need.reduce((a, x) => a + (x.tm && !EvoItems.count(x.tm.code) ? x.tm.price : 0), 0);
    const others = (d.next.get(root(id)) ? family(root(id)) : [id]).filter(x => !line.some(l => l[0] === x));
    const dm = defMult(shown[3]), weak = MAIN_TYPES.filter(t => dm[t] > 1).sort((a, b) => dm[b] - dm[a]), res = MAIN_TYPES.filter(t => dm[t] < 1).sort((a, b) => dm[a] - dm[b]);
    const good = MAIN_TYPES.filter(t => sp[1].some(m => { const x = S.dict.moves[m]; return x.c !== 'status' && (S.dict.chart[x.t]?.[t] ?? 1) > 1; }));
    const ab = Hab.info(shown[0]);
    const stepsBefore = top && !same ? line.slice(line.findIndex(x => x[0] === top.species) + 1) : [];
    const steps = [];
    if (!top) steps.push(['Consiga um', legend(id) ? `Você ainda não tem ${esc(nm(id))}. É lendário ou mítico: procure na Captura e no Reide da semana.` : `Você ainda não tem ${line.length > 1 ? `nenhum da família de ${esc(nm(id))}` : esc(nm(id))}. Procure na Captura, na grama do mapa ou nas Trocas.`, 'captura', 'Ir para a Captura']);
    else steps.push(['Use o seu melhor', `${own.length > 1 ? `Dos ${own.length} da família que você tem, o` : 'O'} mais indicado é ${esc(Safari.label(top))}: ${IV.sum(IV.ofCatch(top.id))} de 186 em IVs (${IV.grade(IV.ofCatch(top.id)).n}).${IV.sum(IV.ofCatch(top.id)) < 125 ? ' Capturar mais pode trazer um com IVs melhores.' : ''}`, 'pc:' + top.id, 'Ver no PC']);
    if (stepsBefore.length) steps.push(['Evolua', stepsBefore.map(([x, h]) => `${esc(nm(x))} (${esc(how(h))})`).join(', depois ') + '.', 'pc:' + top.id + ':evolve', 'Evoluir']);
    if (need.length) steps.push([`Ensine ${need.length > 1 ? 'os golpes' : 'o golpe'}`, need.map(x => `${x.old ? `troque ${esc(mv(x.old).n)} por <b>${esc(mv(x.m).n)}</b>` : `ensine <b>${esc(mv(x.m).n)}</b>`}${x.tm ? ` (${tmName(x.tm.code)})` : ''}`).join('; ').replace(/^./, c => c.toUpperCase()) + `.${cost ? ` Custa ${fmt(cost)} PokéMoedas.` : ''}`,
      cost || !top ? 'tm:' + (need.find(x => x.tm && !EvoItems.count(x.tm.code)) || need[0]).tm.code : 'pc:' + top.id + ':moves', cost || !top ? 'Ver no Market' : 'Ensinar no PC']);
    else if (same) steps.push(['Golpes prontos', 'Ele já tem os 4 melhores golpes.', '', '']);
    const max = Math.max(200, ...st);
    return `<article class="gt-card">
      ${T.from && T.from !== id ? `<p class="gt-from">${esc(nm(T.from))} fica mais forte evoluído. Esta é a melhor versão da família.</p>` : ''}
      <header class="gt-hd"><div class="gt-pic">${spr(shown[0], 'big')}</div><div class="gt-ht"><h2>${esc(mg ? megaName({ name: r[1] }, mg) : r[1])}</h2><div class="gt-tags">${shown[3].map(typeTag).join('')}</div>
        <p><b>${T.pos.get(id)}º mais forte</b> de ${fmt(T.rank.length)}. Vence ${pct(sp[2] / 1000)} das lutas 1 contra 1.</p></div></header>
      ${line.length > 1 || others.length ? `<div class="gt-evo" aria-label="Evoluções">${line.map(([x, h], i) => `${i ? `<span class="gt-how">▶ <small>${esc(how(h))}</small></span>` : ''}<button type="button" data-gt="exact:${x}" aria-pressed="${x === id}">${spr(x)}<span>${esc(nm(x))}</span></button>`).join('')}
        ${others.length ? `<span class="gt-how">ou</span>${others.map(x => `<button type="button" data-gt="exact:${x}" aria-pressed="false">${spr(x)}<span>${esc(nm(x))}</span></button>`).join('')}` : ''}</div>` : ''}
      <section><h3>STATUS NO MÁXIMO</h3>
        ${megas.length ? `<div class="gt-chips">${['Normal', ...megas.map(m => megaName({ name: r[1] }, m))].map((n, i) => `<button type="button" class="chip" data-gt="form:${i}" aria-pressed="${T.form === i}">${esc(n)}</button>`).join('')}</div>` : ''}
        <div class="gt-stats">${st.map((v, i) => `<div class="gt-st"><span>${IV.NAMES[i]}</span><span class="gt-bar"><i style="width:${(v / max * 100).toFixed(1)}%"></i>${mst ? `<em style="width:${(mst[i] / max * 100).toFixed(1)}%"></em>` : ''}</span><b class="num">${v}</b>${mst ? `<small class="num">o seu: ${mst[i]}</small>` : ''}</div>`).join('')}</div>
        <p class="gt-hint">Valores do duelo, no nível 50, com os 6 IVs em 31.${mg ? ' Na batalha, toque em MEGA EVOLUIR. Só dá para usar uma vez por luta.' : ''}</p></section>
      <section><h3>OS 4 MELHORES GOLPES</h3><div class="gt-mvs">${sp[1].map(m => moveCard(m, learnBy.get(m))).join('')}</div></section>
      <section><h3>OS MELHORES ITENS PARA SEGURAR</h3><div class="gt-it" id="gtitems"><p class="gt-hint">Comparando os itens...</p></div></section>
      <section><h3>COMO DEIXAR O SEU ASSIM</h3><ol class="gt-steps">${steps.map(s => `<li><div><b>${s[0]}</b><span>${s[1]}</span></div>${s[2] ? `<button class="btn" type="button" data-gt="${s[2]}">${s[3]}</button>` : ''}</li>`).join('')}</ol></section>
      <section class="gt-two"><div><h3>FORTE CONTRA</h3><div class="gt-tags">${good.map(typeTag).join('') || 'Nenhum tipo'}</div><h3>RESISTE A</h3><div class="gt-tags">${res.map(typeTag).join('') || 'Nenhum tipo'}</div></div>
        <div><h3>CUIDADO COM</h3><div class="gt-tags">${weak.map(t => `<span class="gt-w">${typeTag(t)}${dm[t] > 2 ? '<b>4x</b>' : ''}</span>`).join('') || 'Nenhum tipo'}</div>
        <h3>HABILIDADE</h3>${ab ? `<p class="gt-ab" id="gtab"><b>${esc(ab.n)}</b> ${esc(ab.d)}</p>` : ''}<p class="gt-hint">Já vem ligada: todo ${esc(mg ? megaName({ name: r[1] }, mg) : r[1])} luta com esta habilidade, a melhor dele.</p></div></section>
      <section><h3>MELHOR TIME COM ${esc(r[1].toUpperCase())}</h3>
        <label class="gt-ck"><input type="checkbox" data-gtck="tleg" ${T.tleg ? 'checked' : ''}> Incluir lendários e míticos</label>
        <div id="gtmates"><p class="gt-hint">Montando o time...</p></div></section></article>`;
  }
  function family(id){ const n = T.d.next.get(id); return [id, ...(n ? n.flatMap(([b]) => family(b)) : [])]; }

  // 4 parceiros que cobrem os oponentes que ele não vence
  const mateCache = new Map();
  const mateIds = id => [id, ...T.rank.filter(x => x !== id && !T.d.next.has(x) && (T.tleg || !legend(x))).slice(0, 140)];
  function mates(id){
    const key = id + ':' + T.tleg; if (mateCache.has(key)) return mateCache.get(key);
    const ids = mateIds(id);
    const rows = ids.map(x => row(ideal(x))), sel = GuideCalc.team(rows, [0], 5);
    const v = { ids: sel.map(i => ids[i]), one: T.d.sp[id][2] / 1000, all: GuideCalc.covered(rows, sel) };
    mateCache.set(key, v); return v;
  }
  function drawMates(id){
    const run = ++T.busy;
    setTimeout(async () => {
      if (run === T.busy) await warm(mateIds(id).map(ideal), run);
      const el = $('#gtmates'); if (!el || run !== T.busy || T.id !== id) return;
      const m = mates(id);
      el.innerHTML = `<div class="gt-team">${m.ids.map(x => `<button type="button" data-gt="exact:${x}">${spr(x)}<b>${esc(nm(x))}</b><small>${S.byId.get(x)[3].map(t => TYPE_PT[t] || t).join(' e ')}</small>${Safari.has(x) ? '<i class="gt-have">Você tem</i>' : ''}</button>`).join('')}</div>
        <p class="gt-hint">Sozinho, ${esc(nm(id))} vence ${pct(m.one)} das lutas contra ${T.pool.length} oponentes bem treinados. Com este time, alguém vence ${pct(m.all)}. Toque em cada um para ver a melhor versão.</p>`;
    }, 40);
  }

  // v83: os 3 melhores itens para a melhor versão dele (contas em segura.js)
  const itemCache = new Map();
  async function drawItems(id){
    const live = () => T.id === id && !!$('#gtitems'); let l = itemCache.get(id);
    if (!l) { await new Promise(r => setTimeout(r, 60)); if (!live()) return; l = await Held.rank(ideal(id), live); if (!l) return; itemCache.set(id, l); }
    const el = $('#gtitems'); if (!live()) return; const own = mine(id)[0], ok = own && own.species === id && online();
    el.innerHTML = l.slice(0, 3).map(x => `<div>${Held.icon(x.k)}<div><b>${esc(Held.name(x.k))}</b>${Held.gain(x.d)}<small>${esc(Held.text(x.k))}</small></div></div>`).join('') + (ok ? `<button class="btn" type="button" data-held="${own.id}">Dar um item para o meu ${esc(nm(id))}</button>` : '');
  }

  // ----- o melhor time com o que está no PC
  function pcList(){
    const best = new Map();
    for (const c of Safari.catches) { if (!T.d.sp[c.species]) continue; const l = best.get(c.species), v = IV.sum(IV.ofCatch(c.id)) + (c.moves && c.moves.some(Boolean) ? 20 : 0); if (!l || v > l.v) best.set(c.species, { c, v }); }
    return [...best.values()].map(x => now(x.c)).sort((a, b) => T.d.sp[b.id][2] - T.d.sp[a.id][2]).slice(0, 160);
  }
  function pcTeam(){
    const l = pcList(), rows = l.map(row), sel = GuideCalc.team(rows, [], 5), out = { list: sel.map(i => l[i]), all: rows.length ? GuideCalc.covered(rows, sel) : 0 };
    const t = Duel.team && Duel.team.catches && Duel.team.catches.length === 5 ? Duel.team.catches.map(id => Safari.catches.find(c => c.id === id)) : null;
    if (t && t.every(Boolean)) { const r = t.map(c => row(now(c))); out.cur = GuideCalc.covered(r, [0, 1, 2, 3, 4]); out.same = t.every(c => out.list.some(f => f.c.id === c.id)); if (out.cur > out.all) { out.list = t.map(now); out.all = out.cur; out.same = true; } }
    return out;
  }
  function drawTeam(){
    const el = $('#gtpane'); el.innerHTML = '<p class="gt-hint">Comparando os Pokémon do seu PC...</p>';
    const run = ++T.busy;
    setTimeout(async () => {
      if (run === T.busy) await warm(pcList(), run);
      if (run !== T.busy || T.tab !== 'team' || !$('#gtpane')) return;
      if (!Safari.catches.length) { el.innerHTML = '<div class="gt-empty"><b>Seu PC está vazio.</b><span>Capture alguns Pokémon e volte: o guia escolhe os 5 melhores para você.</span><button class="btn primary" type="button" data-gt="captura">Ir para a Captura</button></div>'; return; }
      const t = T.team = pcTeam(), n = t.list.length;
      el.innerHTML = `<article class="gt-card"><header class="gt-thd"><div><h2>${t.same ? 'Seu time já é o melhor do seu PC' : 'O melhor time do seu PC'}</h2>
          <p>Contra ${T.pool.length} oponentes bem treinados, alguém deste time vence <b>${pct(t.all)}</b> das lutas 1 contra 1.${t.cur != null && !t.same ? ` Com o seu time de hoje, são <b>${pct(t.cur)}</b>.` : ''}</p></div>
          ${n < 5 ? `<span class="gt-hint">${falt(5 - n)} ${5 - n} ${5 - n === 1 ? 'espécie diferente' : 'espécies diferentes'} para fechar 5.</span>` : t.same ? '<button class="btn primary" type="button" data-gt="amigos">Desafiar amigos</button>' : online() ? '<button class="btn primary" type="button" data-gt="use">Usar este time</button>' : ''}</header>
        <div class="gt-list">${t.list.map(f => { const c = f.c, iv = IV.ofCatch(c.id), up = strongest(c.species), need = plan(c.species, f.m.map(m => m.id)), rd = Evo.ready(c);
          const tip = up !== c.species ? `Pode evoluir até ${esc(nm(up))}.` : need.length ? `Ensine ${names(need.map(x => `<b>${esc(mv(x.m).n)}</b>`))} para ele ficar mais forte.` : 'Já tem os 4 melhores golpes.';
          return `<div class="gt-row">${spr(c.species)}<div><b>${esc(Safari.label(c))}</b><div class="gt-tags">${f.t.map(typeTag).join('')}${IV.badge(iv)}</div><small>${tip}</small></div><button class="btn${rd ? ' primary' : ''}" type="button" data-gt="${rd ? 'pc:' + c.id + ':evolve' : 'pick:' + c.species}">${rd ? 'Evoluir' : 'Melhorar'}</button></div>`; }).join('')}</div></article>`;
    }, 40);
  }

  // ----- os mais fortes
  function drawRank(){
    const l = T.rank.filter(id => (!T.rtype || S.byId.get(id)[3].includes(T.rtype)) && (T.rleg || !legend(id)) && (!T.rmine || Safari.has(id))), show = l.slice(0, 40);
    $('#gtpane').innerHTML = `<article class="gt-card"><div class="gt-fil"><label>Tipo <select id="gtrtype"><option value="">Todos</option>${MAIN_TYPES.map(t => `<option value="${t}"${T.rtype === t ? ' selected' : ''}>${TYPE_PT[t]}</option>`).join('')}</select></label>
        <label class="gt-ck"><input type="checkbox" data-gtck="rleg" ${T.rleg ? 'checked' : ''}> Lendários e míticos</label><label class="gt-ck"><input type="checkbox" data-gtck="rmine" ${T.rmine ? 'checked' : ''}> Só os que eu tenho</label></div>
      ${show.length ? `<ol class="gt-rk">${show.map(id => `<li><button type="button" data-gt="exact:${id}"><span class="num">${T.pos.get(id)}º</span>${spr(id)}<b>${esc(nm(id))}</b><span class="gt-tags">${S.byId.get(id)[3].map(typeTag).join('')}</span><span class="gt-pw num">${pct(T.d.sp[id][2] / 1000)}</span>${Safari.has(id) ? '<i class="gt-have">Você tem</i>' : ''}</button></li>`).join('')}</ol>` : '<p class="gt-hint">Nenhum Pokémon com esses filtros.</p>'}
      <p class="gt-hint">A porcentagem é quantas lutas 1 contra 1 ele vence contra as ${T.pool.length} formas finais do jogo, todos no nível 50, com IVs 31 e os melhores golpes.${l.length > 40 ? ` Mostrando 40 de ${fmt(l.length)}.` : ''}</p></article>`;
    $('#gtrtype').addEventListener('change', e => { T.rtype = e.target.value; Music.blip(660, .04); drawRank(); });
  }

  // ----- tela
  function drawFind(){
    if (T.id) { $('#gtpane').innerHTML = detail(T.id); drawItems(T.id); drawMates(T.id); return; }
    const t = (Duel.team && Duel.team.species) || [], top = T.rank.filter(x => !legend(x)).slice(0, 10);
    const line = (h, l) => `<section><h3>${h}</h3><div class="gt-team">${l.map(id => `<button type="button" data-gt="pick:${id}">${spr(id)}<b>${esc(nm(id))}</b></button>`).join('')}</div></section>`;
    $('#gtpane').innerHTML = `<article class="gt-card">${t.length ? line('DO SEU TIME', t) : ''}${line('FORTES E SEM SER LENDÁRIOS', top)}</article>`;
  }
  function pane(){ T.busy++; document.querySelectorAll('#gtview [data-gttab]').forEach(b => b.setAttribute('aria-selected', b.dataset.gttab === T.tab)); ({ find: drawFind, team: drawTeam, rank: drawRank })[T.tab](); }
  function draw(){
    box().innerHTML = `<div class="gt-top"><p>Busque um Pokémon e veja a melhor versão dele: status, golpes e como chegar lá.</p>
        <div class="gt-s"><input id="gtq" type="search" placeholder="Digite o nome ou o número" autocomplete="off" aria-label="Buscar Pokémon no guia" value="${esc(T.q)}"><div class="gt-hits" id="gthits" hidden></div></div>
        <div class="gt-tabs" role="tablist">${[['find', 'Melhor versão'], ['team', 'Meu time ideal'], ['rank', 'Mais fortes']].map(([k, n]) => `<button type="button" role="tab" data-gttab="${k}">${n}</button>`).join('')}</div></div><div id="gtpane"></div>`;
    const q = $('#gtq');
    q.addEventListener('input', () => { T.q = q.value; drawHits(); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { const h = hits()[0]; if (h) { e.preventDefault(); q.blur(); go(h); } } else if (e.key === 'Escape') { T.q = q.value = ''; drawHits(); } });
    pane();
  }
  // pick = vai para a forma mais forte da família; exact = a espécie tocada
  function go(id, exact){ const to = exact ? id : strongest(id); T.from = exact ? null : id; T.next = to; Music.blip(880, .05); const h = '#guia-' + to; if (location.hash === h) show(to); else location.hash = h; }
  function show(id){
    if (T.next !== id) T.from = null; T.next = null;
    T.id = id; T.form = 0; T.tab = 'find'; T.q = ''; const q = $('#gtq'); if (q) { q.value = ''; drawHits(); }
    pane(); window.scrollTo({ top: 0, behavior: 'auto' });
  }
  async function enter(){
    const m = /^#guia-(\d+)$/.exec(location.hash), want = m ? +m[1] : null, tab = /^#guia-time$/.test(location.hash) ? 'team' : null;
    if (!T.d || !$('#gtq')) box().innerHTML = '<p class="gt-hint">Abrindo o guia...</p>';
    try { await load(); } catch (e) { box().innerHTML = '<div class="gt-empty"><b>Não foi possível abrir o guia.</b><span>Confira a internet e tente de novo.</span><button class="btn" type="button" data-gt="retry">Tentar de novo</button></div>'; return; }
    if (!Safari.loaded) await Safari.load().catch(() => {});
    if ($('#gtview').hidden) return;
    T.id = want && T.d.sp[want] ? want : null; if (T.next !== T.id) T.from = null; T.next = null; T.form = 0; T.q = ''; if (T.id) T.tab = 'find'; else if (tab) T.tab = tab;
    draw();
    // bolsa, evoluções e time chegam depois e só atualizam os textos
    if (online()) Promise.all([EvoItems.load(), Held.load(), Evo.load().catch(() => {}), Duel.team ? 0 : Duel.loadTeam()]).then(() => { if (!$('#gtview').hidden && !$('#gthits:not([hidden])')) pane(); }).catch(() => {});
  }
  function route(){ const m = /^#guia-(\d+)$/.exec(location.hash); if (T.d && $('#gtq') && m && T.d.sp[+m[1]]) show(+m[1]); else enter(); }
  function leave(){ T.busy++; }

  document.addEventListener('click', e => {
    const tb = e.target.closest('[data-gttab]');
    if (tb) { T.tab = tb.dataset.gttab; Music.blip(660, .04); pane(); return; }
    const a = e.target.closest('#gtview [data-gt]');
    if (!a) { const h = $('#gthits'); if (h && !h.hidden && !e.target.closest('.gt-s')) h.hidden = true; return; }
    const [k, v, act] = a.dataset.gt.split(':');
    if (k === 'pick') go(+v); else if (k === 'exact') go(+v, true);
    else if (k === 'form') { T.form = +v; Music.blip(660, .04); pane(); }
    else if (k === 'pc') { PC.select(+v, act || null); location.hash = 'pc'; }
    else if (k === 'tm') EvoItems.goto(v);
    else if (k === 'use') { Duel.wantBuild(T.team.list.map(f => f.c.id)); location.hash = 'amigos'; }
    else if (k === 'retry') enter();
    else location.hash = k;
  });
  document.addEventListener('change', e => { const c = e.target.closest('#gtview [data-gtck]'); if (!c) return; T[c.dataset.gtck] = c.checked; Music.blip(660, .04); if (c.dataset.gtck === 'tleg') drawMates(T.id); else drawRank(); });
  return { enter, route, leave, load, get data(){ return T; }, _: { ideal, now, row, pcList, pcTeam, mates } };
})();
