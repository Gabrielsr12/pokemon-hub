// ---------- v73 (2026-12-21): IVs nas batalhas com cartas (pedido do Gabriel). Cada Pokémon tem 6 IVs, de 0 a 31
// (PS, Ataque, Defesa, At. Esp., Def. Esp. e Velocidade), que entram na conta dos atributos: um 31 vale até +15 no
// atributo no nível 50. As cartas sorteadas ganham IVs novos a cada partida; os Pokémon do PC (Torre de Batalha) têm
// IVs fixos, tirados do número dele no PC, e aparecem no PC. Líderes, Liga e andares altos da Torre têm IVs mínimos.
const IV = (() => {
  const NAMES = ['PS', 'Ataque', 'Defesa', 'At. Esp.', 'Def. Esp.', 'Velocidade'];
  const GRADES = [
    { min: .9, n: 'Incrível', s: 3, c: 'g3' }, { min: .67, n: 'Muito bom', s: 2, c: 'g2' },
    { min: .4, n: 'Bom', s: 1, c: 'g1' }, { min: 0, n: 'Comum', s: 0, c: 'g0' }];
  // gerador com semente (mulberry32) para os IVs fixos dos Pokémon do PC
  function seeded(str){
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const six = (R, min = 0) => Array.from({ length: 6 }, () => min + Math.floor(R() * (32 - min)));
  const roll = (min = 0) => six(Math.random, Math.max(0, Math.min(31, min | 0)));
  const ofKey = key => six(seeded('pokehub-iv:' + key));
  const ofCatch = id => ofKey('pc:' + id);
  const sum = iv => iv.reduce((a, b) => a + b, 0);
  const pct = iv => sum(iv) / 186;
  const grade = iv => GRADES.find(g => pct(iv) >= g.min);
  const stars = n => '★'.repeat(n) + (n < 3 ? `<i class="iv-off">${'★'.repeat(3 - n)}</i>` : '');
  // etiqueta curta (HUD da batalha)
  const badge = (iv, attrs = '') => { const g = grade(iv); return `<span class="iv-b ${g.c}" ${attrs} title="IVs: ${g.n} (${sum(iv)} de 186)">IV ${stars(g.s)}</span>`; };
  // as 6 barras com o juiz
  function bars(iv){
    const g = grade(iv), best = Math.max(...iv);
    return `<div class="iv-box"><div class="iv-head"><b class="${g.c}">${stars(g.s)} ${g.n}</b><span class="num">${sum(iv)} de 186</span></div>
      ${iv.map((v, i) => `<div class="iv-row${v === best ? ' best' : ''}"><span>${NAMES[i]}</span><span class="iv-bar"><i style="width:${(v / 31 * 100).toFixed(0)}%"></i></span><b class="num">${v}${v === 31 ? ' <em>Perfeito</em>' : ''}</b></div>`).join('')}</div>`;
  }
  // texto do juiz: o melhor atributo
  function judge(iv){
    const best = Math.max(...iv), who = NAMES.filter((n, i) => iv[i] === best);
    return `${grade(iv).n}. ${who.length > 2 ? 'Vários atributos se destacam' : `O destaque é ${who.join(' e ')}`}${best === 31 ? ', no máximo' : ''}.`;
  }
  return { roll, ofKey, ofCatch, sum, pct, grade, badge, bars, judge, NAMES };
})();
