// ---------- v80 (2026-12-22): contas do Guia do Time (a tela fica em guia.js). Usa as mesmas fórmulas da batalha (damage em
// batalha.js: nível 50, IVs, tipo, precisão, críticos) para simular lutas 1 contra 1 e responder "quem é mais forte" e
// "quais 4 golpes são os melhores". scripts/guia-dados.mjs usa este mesmo arquivo para gerar data/guia.json.
// Lutador: { t: tipos, s: [PS, Atq, Def, AtE, DfE, Vel], m: [golpes { id, t, c, p, a }] }
const GuideCalc = (() => {
  const L = 50;
  const stats = (raw, iv) => raw.map((b, i) => i === 0 ? Math.floor((2 * b + (iv ? iv[0] : 31)) * L / 100) + L + 10 : Math.floor((2 * b + (iv ? iv[i] : 31)) * L / 100) + 5);
  const eff = (chart, mt, types) => types.reduce((x, t) => x * (chart[mt]?.[t] ?? 1), 1);
  // dano médio de um acerto normal (igual a damage(a, d, mv, false) em batalha.js)
  function hit(chart, a, d, m){
    const e = eff(chart, m.t, d.t); if (e === 0) return 0;
    const fx = Golpe.FIXED[m.id];
    if (fx) return fx === 'half' ? Math.max(1, Math.floor(d.s[0] / 2)) : fx === 'level' ? L : fx;
    if (!m.p) return 0;
    const ph = m.c === 'physical', A = ph ? a.s[1] : a.s[3], D = ph ? d.s[2] : d.s[4];
    const base = Math.floor(Math.floor(Math.floor(2 * L / 5 + 2) * m.p * A / D) / 50) + 2;
    return Math.max(1, Math.floor(base * (a.t.includes(m.t) ? 1.5 : 1) * e * .925));
  }
  // peso do golpe por turno: precisão, críticos, vários acertos, turnos perdidos, recuo e dreno
  function weight(m){
    if (m.c === 'status') return 0;
    const i = Golpe.info(m), fx = Golpe.FIXED[m.id];
    let w = (m.a ?? 100) / 100;
    if (!fx) w *= 1 + [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, i.crit)] * .5;
    if (i.minH) w *= (i.minH + i.maxH) / 2;
    if (Golpe.SEMI[m.id] || Golpe.CHARGE[m.id] || Golpe.RECHARGE.has(m.id)) w *= .5;
    if (Golpe.SELFKO.has(m.id)) w *= .15;
    if (i.drain < 0) w *= .9; else if (i.drain > 0) w *= 1.1;
    if (fx === 'half') w *= .6;
    return w;
  }
  // fração dos PS do alvo que o golpe tira por turno
  const frac = (chart, a, d, m) => { const w = weight(m); return w ? hit(chart, a, d, m) * w / d.s[0] : 0; };
  const best = (chart, a, d) => { let v = 0; for (const m of a.m) { const f = frac(chart, a, d, m); if (f > v) v = f; } return v; };
  // luta 1 contra 1: 1 = vence, 0 = perde, 0,5 = empate (mesmos turnos e mesma velocidade)
  function duel(chart, a, d){
    const fa = best(chart, a, d), fd = best(chart, d, a);
    if (!fa && !fd) return .5;
    const na = fa ? Math.ceil(1 / fa) : 999, nd = fd ? Math.ceil(1 / fd) : 999;
    return na < nd ? 1 : na > nd ? 0 : a.s[5] > d.s[5] ? 1 : a.s[5] < d.s[5] ? 0 : .5;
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
  return { stats, hit, weight, frac, duel, row, mean, moveset, team, covered };
})();
