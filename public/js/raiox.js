// ---------- v82 (2026-12-22): Raio X do duelo. Antes de desafiar um amigo, compara os dois times como eles vão lutar (IVs, golpes de
// MT, habilidades) e mostra quem vence quem, qual carta usar contra cada um e o melhor time do PC contra aquele amigo.
// "Treinar" abre a mesma luta sem valer nada: não chama o servidor. Contas em guia-calc.js. Sem migração. Prefixo rx-.
const RaioX = (() => {
  let run = 0, X = null;
  const chart = () => S.dict.chart;
  const spr = (f, cls = '') => `<img class="${cls}" src="${S.front[f.id] || ''}" alt="${esc(f.name)}" title="${esc(f.name)}" loading="lazy">`;
  // um Pokémon do time como ele entra no duelo. x = { id: número no PC, species, moves }
  function build(x){
    const r = S.byId.get(x.species), sp = Guide.data.d.sp[x.species]; if (!r || !sp) return null;
    return { id: x.species, cid: x.id, name: r[1], t: r[3], s: GuideCalc.stats(r[4], IV.ofCatch(x.id)), m: applyMoves(sp[0], x.moves).map(m => ({ id: m, ...S.dict.moves[m] })), ab: Hab.of(x.species), it: x.held || '' };
  }
  const grid = (mine, foes) => mine.map(a => foes.map(d => GuideCalc.duel(chart(), a, d)));
  const wins = g => g.reduce((t, r) => t + r.reduce((x, v) => x + v, 0), 0);
  // a melhor carta contra d: entre os que vencem, o que tira mais e leva menos
  function answer(mine, d, k, g){
    let top = null;
    mine.forEach((a, i) => { if (g[i][k] < 1) return; const v = Math.min(1.5, GuideCalc.best(chart(), a, d)) - GuideCalc.best(chart(), d, a); if (!top || v > top.v) top = { a, v }; });
    return top && top.a;
  }
  // os 5 do PC que mais vencem este time (cobrindo todos os adversários)
  function counter(foes){
    const l = Guide._.pcList().map(f => ({ ...f, name: S.byId.get(f.id)[1], cid: f.c.id })); if (l.length < 5) return null;
    const rows = l.map(a => Float32Array.from(foes, d => GuideCalc.duel(chart(), a, d))), sel = GuideCalc.team(rows, [], 5, 1.2);
    return { list: sel.map(i => l[i]), n: sel.reduce((t, i) => t + rows[i].reduce((x, v) => x + v, 0), 0) };
  }
  const verdict = n => n >= 15 ? ['Você é favorito', 'good'] : n >= 10 ? ['Luta equilibrada', 'even'] : ['Vai ser difícil', 'hard'];
  const n25 = n => String(n).replace('.', ',');

  async function open(opp){
    const me = ++run; X = null;
    Pop.open('raiox', '<h2 class="rw-h">RAIO X DO DUELO</h2><p class="rw-sub">Comparando os dois times...</p>', 'Raio X do duelo');
    const live = () => me === run && Pop.el && Pop.el.id === 'raiox';
    const fail = t => { if (live()) Pop.el.querySelector('.rwin').innerHTML = `<h2 class="rw-h">RAIO X DO DUELO</h2><p class="rw-sub">${t}</p>`; };
    try {
      const [, a, b] = await Promise.all([Guide.load(), teamMoves(Rank.me.id), teamMoves(opp.id, true), Safari.loaded ? 0 : Safari.load(), Held.load()]);
      if (!live()) return;
      const mine = a.map(build).filter(Boolean), foes = b.map(build).filter(Boolean);
      if (foes.length !== 5) return fail(`Não foi possível ver o time de ${esc(opp.nickname)} agora. Tente de novo.`);
      if (mine.length !== 5) return fail('Registre o seu time de 5 para comparar.');
      const g = grid(mine, foes), n = wins(g), c = counter(foes), same = c && c.list.every(f => mine.some(m => m.cid === f.cid));
      X = { opp, mine, foes, n, c: c && !same && c.n > n ? c : null, raw: { a, b } };
      const v = verdict(n);
      Pop.el.querySelector('.rwin').innerHTML = `<h2 class="rw-h">RAIO X DO DUELO</h2>
        <div class="rx-top ${v[1]}"><b>${v[0]} contra ${esc(opp.nickname)}</b><span>Seu time vence <b>${n25(n)} de 25</b> confrontos 1 contra 1.</span><i class="rx-bar"><i style="width:${n * 4}%"></i></i></div>
        <h3 class="rx-h">QUEM USAR CONTRA CADA UM</h3>
        <div class="rx-list">${foes.map((d, k) => { const u = answer(mine, d, k, g), ab = Hab.info(d.id);
          return `<div class="rx-row"><div class="rx-f">${spr(d)}<div><b>${esc(d.name)}</b><span class="rx-t">${d.t.map(typeTag).join('')}</span>${ab && ab.on ? `<small>${esc(ab.n)}: ${esc(ab.d)}</small>` : ''}${d.it ? `<small class="sg-rx">${Held.icon(d.it)}<span>Segura ${esc(Held.name(d.it))}</span></small>` : ''}</div></div>
            <div class="rx-u${u ? '' : ' no'}">${u ? `${spr(u)}<span>Use<b>${esc(u.name)}</b></span>` : '<span>Cuidado<b>Nenhum dos seus vence sozinho</b></span>'}</div></div>`; }).join('')}</div>
        <details class="rx-d"><summary>Ver os 25 confrontos</summary><div class="rx-g"><span></span>${foes.map(d => spr(d)).join('')}${mine.map((m, i) => spr(m) + g[i].map((v, k) => `<b class="${v === 1 ? 'w' : v === 0 ? 'l' : 'e'}" title="${esc(m.name)} contra ${esc(foes[k].name)}">${v === 1 ? 'V' : v === 0 ? 'D' : 'E'}</b>`).join('')).join('')}</div>
          <p class="rx-n">Suas cartas estão nas linhas. V = vence, D = perde, E = empate. É uma estimativa com nível 50, IVs, golpes, habilidades e itens reais dos dois times: sorte, trocas e a Bolsa mudam a luta.</p></details>
        ${X.c ? `<div class="rx-c"><b>Seu PC tem um time melhor contra ${esc(opp.nickname)}</b><span>Estes 5 vencem ${n25(X.c.n)} de 25 confrontos.</span><div class="rx-five">${X.c.list.map(f => `<span>${spr(f)}<small>${esc(f.name)}</small></span>`).join('')}</div><button class="btn" type="button" data-rx="use">Usar este time</button></div>` : ''}
        <div class="rx-act">${opp.locked ? '' : `<button class="btn primary" type="button" data-rx="go">${opp.cup ? 'Lutar agora' : 'Desafiar'}</button>`}<button class="btn" type="button" data-rx="train">Treinar</button></div>
        <p class="rx-n">O treino é a mesma luta, mas não vale pontos nem PokéMoedas.</p>`;
    } catch (e) { console.warn('raio x', e.message); fail('Não foi possível comparar os times agora. Confira a internet e tente de novo.'); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('#raiox [data-rx]'); if (!b || !X) return;
    const x = X; Pop.close(true); Music.blip(880, .05);
    if (b.dataset.rx === 'go') { if (x.opp.cup) Cup.play(); else Duel.challenge(x.opp.id); }
    else if (b.dataset.rx === 'train') { if (x.opp.cup) Duel.fromTrain({ id: x.opp.id, nickname: x.opp.nickname, avatar: x.opp.avatar }, x.raw); else Duel.train(x.opp, x.raw); }
    else if (x.opp.cup) { Duel.wantBuild(x.c.list.map(f => f.cid)); location.hash = 'amigos'; }
    else Duel.build(x.c.list.map(f => f.cid));
  });
  return { open, _: { build, grid, wins, answer, counter } };
})();
