// ---------- v80 (2026-12-22): contas do Guia do Time (a tela fica em guia.js). Usa as mesmas fórmulas da batalha (damage em
// batalha.js: nível 50, IVs, tipo, precisão, críticos) para simular lutas 1 contra 1 e responder "quem é mais forte" e
// "quais 4 golpes são os melhores". scripts/guia-dados.mjs usa este mesmo arquivo para gerar data/guia.json.
// v81: as habilidades entram na conta (Hab, em habilidades.js).
// Lutador: { t: tipos, s: [PS, Atq, Def, AtE, DfE, Vel], m: [golpes { id, t, c, p, a }], ab: código da habilidade, it: item que segura }
const GuideCalc = (() => {
  const L = 50;
  const stats = (raw, iv) => raw.map((b, i) => i === 0 && b === 1 ? 1 : i === 0 ? Math.floor((2 * b + (iv ? iv[0] : 31)) * L / 100) + L + 10 : Math.floor((2 * b + (iv ? iv[i] : 31)) * L / 100) + 5);
  // o mesmo lutador no formato da batalha; os PS ficam um pouco abaixo do máximo porque o que só vale com PS cheios entra em duel()
  const prep = f => { if (!f.types) { f.types = f.t; f.st = f.s; f.max = f.s[0]; f.hp = f.max * .9; f.lv = L; f.ab = f.ab || ''; } return f; };
  // dano médio de um acerto normal (igual a damage(a, d, mv, false) em batalha.js)
  function hit(chart, a, d, m, fl){
    prep(a); prep(d);
    const x = Hab.calc(a, d, m, { fl: fl || Hab.duelField(a, d), guide: true }), e = x.e; if (e === 0) return 0;
    const fx = Golpe.FIXED[m.id];
    if (fx) return fx === 'half' ? Math.max(1, Math.floor(d.s[0] / 2)) : fx === 'level' ? L : fx;
    if (!m.p) return 0;
    const ph = m.c === 'physical', A = (ph ? a.s[1] : a.s[3]) * x.atk * Hab.duelAtk(a, d, ph), D = (ph ? d.s[2] : d.s[4]) * x.def * (ph && d.ab === 'dauntlessshield' ? 1.5 : 1);
    const base = Math.floor(Math.floor(Math.floor(2 * L / 5 + 2) * (m.p * x.pow) * A / D) / 50) + 2;
    return Math.max(1, Math.floor(base * x.stab * e * .925 * x.fin));
  }
  // peso do golpe por turno: precisão, críticos, vários acertos, turnos perdidos, recuo e dreno
  function weight(m, a, d, fl){
    if (m.c === 'status') return 0;
    const i = Golpe.info(m), fx = Golpe.FIXED[m.id], A = a.ab;
    let w = m.a == null ? 1 : Math.min(1, m.a / 100 * Hab.acc(prep(a), prep(d), m, fl || Hab.duelField(a, d)));
    if (!fx) w *= 1 + [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, i.crit + (A === 'superluck' ? 1 : 0) + (a.it === 'scope-lens' ? 1 : 0))] * (A === 'sniper' ? 1.25 : .5);
    if (i.minH) w *= A === 'skilllink' ? i.maxH : (i.minH + i.maxH) / 2;
    if (Golpe.SEMI[m.id] || Golpe.CHARGE[m.id] || Golpe.RECHARGE.has(m.id)) w *= .5;
    if (Golpe.SELFKO.has(m.id)) w *= .15;
    if (i.drain < 0) w *= A === 'rockhead' || A === 'magicguard' ? 1 : .9; else if (i.drain > 0) w *= 1.1;
    if (fx === 'half') w *= .6;
    return w;
  }
  // fração dos PS do alvo que o golpe tira por turno
  const frac = (chart, a, d, m, fl) => { const w = weight(m, a, d, fl); return w ? hit(chart, a, d, m, fl) * w / d.s[0] : 0; };
  const top = (chart, a, d) => { let v = 0, mv = null; const fl = Hab.duelField(a, d); for (const m of a.m) { const f = frac(chart, a, d, m, fl); if (f > v) { v = f; mv = m; } } return { v, m: mv }; };
  const best = (chart, a, d) => top(chart, a, d).v;
  // v83: o que d perde por turno, contando os itens: cura das Sobras e do Sino, recuo do Orbe da Vida e do Capacete Rochoso
  function drain(a, d, A, D){
    let v = A.v;
    if (d.it === 'leftovers') v -= 1 / 16; else if (d.it === 'shell-bell') v -= D.v * a.s[0] / 8 / d.s[0]; else if (d.it === 'life-orb' && D.v && d.ab !== 'magicguard' && d.ab !== 'sheerforce') v += .1;
    if (a.it === 'rocky-helmet' && D.m && d.ab !== 'magicguard' && Hab.has('c', D.m)) v += 1 / 6;
    return Math.max(0, v);
  }
  // turnos para derrubar, com o que protege o primeiro golpe (Multiscale, Disguise, Sturdy) e a preguiça do Truant
  function turns(f, a, d){
    if (!f) return 999;
    const k = d.ab, br = ['moldbreaker', 'teravolt', 'turboblaze', 'neutralizinggas'].includes(a.ab);
    let n = Math.ceil(1 / f + (k === 'shadowshield' || !br && ['multiscale', 'terashell', 'iceface'].includes(k) ? .5 : 0));
    if (!br && k === 'disguise') n = 1 + Math.ceil(.875 / f);
    if (!br && k === 'sturdy' && d.s[0] > 1) n = Math.max(2, n);
    if (d.it === 'focus-sash') n = Math.max(2, n);
    return a.ab === 'truant' ? n * 2 - 1 : n;
  }
  // luta 1 contra 1: 1 = vence, 0 = perde, 0,5 = empate (mesmos turnos e mesma velocidade)
  function duel(chart, a, d){
    const A = top(chart, a, d), D = top(chart, d, a), it = a.it || d.it, fa = it ? drain(a, d, A, D) : A.v, fd = it ? drain(d, a, D, A) : D.v;
    if (!fa && !fd) return .5;
    let na = turns(fa, a, d), nd = turns(fd, d, a); const fl = Hab.duelField(a, d);
    const sp = (f, o, n) => Hab.speed(prep(f), prep(o), fl) * (f.ab === 'speedboost' && n > 1 ? 1.5 : 1), sa = sp(a, d, na), sd = sp(d, a, nd);
    if (it) {
      // Balão de Ar atrasa um golpe de Terra; Seguro-Fraqueza dobra a força depois do primeiro golpe super efetivo
      if (d.it === 'air-balloon' && A.m && A.m.t === 'ground') na++; if (a.it === 'air-balloon' && D.m && D.m.t === 'ground') nd++;
      const sup = (x, y, m) => m && Hab.calc(prep(x), prep(y), m, { fl, guide: true }).e > 1;
      const na0 = na, nd0 = nd;
      if (a.it === 'weakness-policy' && nd0 > 1 && na0 > 1 && sup(d, a, D.m)) na = 1 + Math.ceil((na0 - 1) / 2);
      if (d.it === 'weakness-policy' && na0 > 1 && nd0 > 1 && sup(a, d, A.m)) nd = 1 + Math.ceil((nd0 - 1) / 2);
    }
    if (na === nd && sa !== sd && it) { const q = (sa < sd ? a : d).it === 'quick-claw' ? .2 : 0; return sa > sd ? 1 - q : q; }
    return na < nd ? 1 : na > nd ? 0 : sa > sd ? 1 : sa < sd ? 0 : .5;
  }
  const row = (chart, a, pool) => { const r = new Float32Array(pool.length); for (let i = 0; i < pool.length; i++) r[i] = duel(chart, a, pool[i]); return r; };
  const mean = r => { let s = 0; for (const v of r) s += v; return s / r.length; };

  // os 4 melhores golpes entre os naturais (base) e os de MT/MO (extra). Só troca um golpe natural quando a troca vale a pena,
  // e guarda o golpe de estado natural quando o 4º ataque quase não acrescenta nada.
  function moveset(chart, me, base, extra, pool){
    const all = [...base, ...extra.filter(m => !base.some(b => b.id === m.id))].filter(m => m.c !== 'status');
    const T = all.map(m => { const r = new Float32Array(pool.length); for (let i = 0; i < pool.length; i++) r[i] = Math.min(1, frac(chart, me, pool[i], m)); return r; });
    const natural = i => base.includes(all[i]);
    const val = set => { let s = 0; for (let k = 0; k < pool.length; k++) { let b = 0; for (const i of set) if (T[i][k] > b) b = T[i][k]; s += b; } return s / pool.length + .003 * set.filter(natural).length; };
    let set = [];
    while (set.length < Math.min(4, all.length)) {
      let bi = -1, bv = -1;
      for (let i = 0; i < all.length; i++) if (!set.includes(i)) { const v = val([...set, i]); if (v > bv) { bv = v; bi = i; } }
      set.push(bi);
    }
    for (let go = true, n = 0; go && n < 12; n++) {
      go = false; const cur = val(set); let top = cur + 1e-6, sw = null;
      for (let k = 0; k < set.length; k++) for (let i = 0; i < all.length; i++) if (!set.includes(i)) { const s = set.slice(); s[k] = i; const v = val(s); if (v > top) { top = v; sw = s; } }
      if (sw) { set = sw; go = true; }
    }
    const st = base.find(m => m.c === 'status');
    if (st && set.length === 4) {
      let bk = 0, bv = -1;
      for (let k = 0; k < 4; k++) { const v = val(set.filter((x, j) => j !== k)); if (v > bv) { bv = v; bk = k; } }
      if (val(set) - bv < .015) { set.splice(bk, 1); return [...set.map(i => all[i]), st]; }
    }
    const out = set.map(i => all[i]);
    if (st && out.length < 4) out.push(st);
    return out;
  }
  // monta um grupo de n lutadores que se completam: rows[i] = resultado de cada um contra o pool. "fix" já estão no time.
  function team(rows, fix, n, solo = .35){
    const len = rows[0] ? rows[0].length : 0, sel = fix.slice(), avg = rows.map(mean);
    const cover = s => { let t = 0; for (let k = 0; k < len; k++) { let miss = 1; for (const i of s) miss *= 1 - rows[i][k] * .8; t += 1 - miss; } return t / len + solo * s.reduce((x, i) => x + avg[i], 0) / n; };
    while (sel.length < Math.min(n, rows.length)) {
      let bi = -1, bv = -1;
      for (let i = 0; i < rows.length; i++) if (!sel.includes(i)) { const v = cover([...sel, i]); if (v > bv) { bv = v; bi = i; } }
      sel.push(bi);
    }
    return sel;
  }
  // quantos do pool pelo menos um do time vence
  const covered = (rows, sel) => { const len = rows[0] ? rows[0].length : 1; let t = 0; for (let k = 0; k < len; k++) if (sel.some(i => rows[i][k] === 1)) t++; return t / len; };
  return { stats, hit, weight, frac, best, duel, row, mean, moveset, team, covered };
})();
