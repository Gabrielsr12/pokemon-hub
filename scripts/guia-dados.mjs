// v80 (2026-12-22): gera public/data/guia.json, os dados do Guia do Time (melhores golpes, força e evoluções de cada espécie).
// v81: gera também public/data/habilidades.json: a habilidade com que cada Pokémon luta (a que mais vence nas contas da batalha)
// e o texto de cada habilidade que tem efeito (scripts/habilidades-texto.txt: só as que habilidades.js sabe fazer).
// Rodar de novo se mudarem: as regras da batalha, data/golpes.json, as MTs/MOs (migração 0028) ou as evoluções.
//   node scripts/guia-dados.mjs [sets.json]
// sets.json (opcional) = data/random-battles/gen9/sets.json do Pokémon Showdown (MIT), só para a habilidade indicada nos jogos.
// Sem ele, as habilidades que já estão no guia.json são mantidas.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, J = f => JSON.parse(readFileSync(root + 'public/data/' + f, 'utf8'));
const S = { dict: J('dict.json'), index: J('index.json') }, chunks = J('chunks.json'), details = {};
for (const c of new Set(Object.values(chunks))) Object.assign(details, J(`details-${c}.json`));
const src = f => readFileSync(root + 'public/js/' + f, 'utf8');
const text = Object.fromEntries(readFileSync(root + 'scripts/habilidades-texto.txt', 'utf8').trim().split('\n').map(l => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)]; }));
const HD = { p: {}, t: text };
const { Golpe, Hab, C } = await new Function('lazy', 'S', `${src('golpes.js')}\n${src('habilidades.js')}\n${src('guia-calc.js')}\nreturn Promise.all([Golpe.load(), Hab.load()]).then(() => ({ Golpe, Hab, C: GuideCalc }));`)(f => Promise.resolve(/habilidades/.test(f) ? HD : J('golpes.json')), S);
const chart = S.dict.chart, mv = id => ({ id, ...S.dict.moves[id] });

// mesmas regras de baseMoves() em batalha.js
function baseMoves(id){
  const d = details[id], set = (d.mvs.find(([, l]) => l.some(x => x[1] === 1)) || d.mvs[0] || ['', []])[1];
  const learned = set.filter(x => x[1] === 1 && x[2] <= 50).sort((a, b) => b[2] - a[2]).map(x => x[0]), dmg = [], st = [];
  for (const m of learned) { const x = S.dict.moves[m]; if (!x || dmg.includes(m) || st.includes(m)) continue;
    if (x.c !== 'status' && (x.p || Golpe.FIXED[m])) { if (dmg.length < 4) dmg.push(m); }
    else if (x.c === 'status' && !st.length && Golpe.usable({ id: m, ...x })) st.push(m); }
  if (!dmg.length) dmg.push(33);
  return st.length && dmg.length >= 2 ? [...dmg.slice(0, 3), st[0]] : dmg.slice(0, 4);
}
// MTs e MOs da migração 0028: código, golpe, preço e quem aprende
const tms = [...readFileSync(root + 'supabase/migrations/0028_evolucao_pedras_tms.sql', 'utf8').matchAll(/\('((?:tm|hm)\d\d)','..',(\d+),(\d+),'\{([\d,]*)\}'/g)]
  .map(m => ({ code: m[1], move: +m[2], price: +m[3], who: new Set(m[4].split(',').map(Number)) }));
if (tms.length !== 38) throw new Error('MTs/MOs: ' + tms.length);
// evoluções do jogo (tabela pokehub_evolutions em 2026-12-22): de, para, nível | pedra | trade
const evo = readFileSync(root + 'scripts/guia-evolucoes.txt', 'utf8').trim().split(';').map(x => { const [a, b, h] = x.split(','); return [+a, +b, /^\d+$/.test(h) ? +h : h]; });
const from = new Set(evo.map(e => e[0]));

const sp = S.index.filter(r => r[0] <= 1025).map(r => ({ id: r[0], slug: r[7], t: r[3], s: C.stats(r[4]), base: baseMoves(r[0]).map(mv) }));
const finals = sp.filter(x => !from.has(x.id));

// ----- habilidades indicadas nos jogos oficiais (só desempatam)
let ab = {}; const out = root + 'public/data/guia.json';
if (process.argv[2]) {
  const sets = JSON.parse(readFileSync(process.argv[2], 'utf8')), key = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const x of sp) {
    const own = details[x.id].ab.map(a => a[0]), k = sets[key(x.slug)] || sets[key(x.slug.split('-')[0])]; if (!k) continue;
    const n = {}; k.sets.forEach(s => s.abilities.forEach(a => { n[a] = (n[a] || 0) + 1; }));
    const id = own.map(i => [i, n[S.dict.abilities[i].n] || 0]).sort((a, b) => b[1] - a[1])[0];
    if (id && id[1]) ab[x.id] = id[0];
  }
} else if (existsSync(out)) ab = JSON.parse(readFileSync(out, 'utf8')).ab || {};
// ----- v81: a melhor habilidade de cada Pokémon. A conta 1 contra 1 não vê o que acontece ao longo da luta: BON completa.
const BON = { regenerator: .05, moxie: .05, beastboost: .06, intimidate: .02, speedboost: .03, magicbounce: .03, magicguard: .04, roughskin: .035, ironbarbs: .035, static: .025, flamebody: .03, effectspore: .025, poisonpoint: .02,
  serenegrace: .03, naturalcure: .015, defiant: .015, competitive: .015, contrary: .05, unaware: .03, stamina: .04, prankster: .03, noguard: .01, poisontouch: .02, toxicchain: .04, innerfocus: .008, sturdy: .02, disguise: .02, shedskin: .012,
  poisonheal: .01, guts: .02, moody: .05, weakarmor: .01, justified: .005, berserk: .015, angershell: .025, grimneigh: .05, chillingneigh: .05, soulheart: .05, battlebond: .04, supremeoverlord: .04, powerconstruct: .1, stancechange: .1, zenmode: .02,
  schooling: .2, zerotohero: .1, terashift: .1, shieldsdown: .1, imposter: .5, gooey: .02, tanglinghair: .02, cursedbody: .02, mummy: .015, wanderingspirit: .01, goodasgold: .03, purifyingsalt: .02, earlybird: .005, shielddust: .015, clearbody: .008, synchronize: .006,
  whitesmoke: .008, trace: .02, download: .05, overgrow: .02, blaze: .02, torrent: .02, swarm: .02, defeatist: -.05, gorillatactics: -.03, neutralizinggas: .02, comatose: .02, thermalexchange: .01, electromorphosis: .04, cottondown: .02, aftermath: .01,
  drizzle: .01, drought: .01, sandstream: .015, snowwarning: .005, mirrorarmor: .01, simple: .005, limber: .005, immunity: .006, insomnia: .005, vitalspirit: .005, owntempo: .005, waterveil: .004, stakeout: .01, analytic: .02, steamengine: .015, spicyspray: .04, rattled: .006, angerpoint: .005, battlearmor: .01, shellarmor: .01 };
const byId = new Map(sp.map(x => [x.id, x])), raw = new Map(S.index.map(r => [r[0], r]));
const cands = S.index.filter(r => details[r[0]] && details[r[0]].ab.length).map(r => { let b = byId.get(r[0]); if (!b) { b = { id: r[0], t: r[3], s: C.stats(r[4]), base: (details[r[0]].mvs || []).length ? baseMoves(r[0]).map(mv) : (byId.get(r[2]) || {}).base }; }
  return { ...b, sp: r[2], opts: [...new Set(details[r[0]].ab.map(a => a[0]))] }; }).filter(x => x.base);
const tmOf = x => tms.filter(t => t.who.has(x.sp || x.id)).map(t => mv(t.move));
for (const x of cands) HD.p[x.id] = ab[x.id] && text[ab[x.id]] ? ab[x.id] : x.opts.find(i => text[i]) || x.opts[0];
for (let n = 0; n < 2; n++) {
  const pool = finals.map(f => { const b = { id: f.id, t: f.t, s: f.s, base: f.base, ab: Hab.of(f.id) }; b.m = b.base; return b; });
  const next = {};
  for (const c of cands) {
    if (c.opts.length === 1) { next[c.id] = c.opts[0]; continue; }
    let top = null;
    for (const i of c.opts) { const k = Hab.key(i), me = { t: c.t, s: c.s, ab: k, m: [...c.base, ...tmOf(c)] };
      const v = k ? C.mean(C.row(chart, me, pool)) + (BON[k] || 0) + (ab[c.id] === i ? .01 : 0) + .002 : ab[c.id] === i ? .001 - 1 : -1; if (!top || v > top[1]) top = [i, v]; }
    next[c.id] = top[0];
  }
  HD.p = next;
}
for (const x of sp) x.ab = Hab.of(x.id);
for (const x of sp) x.m = C.moveset(chart, x, x.base, tms.filter(t => t.who.has(x.id)).map(t => mv(t.move)), finals);
for (const x of sp) x.w = C.mean(C.row(chart, x, finals));

const rank = sp.slice().sort((a, b) => b.w - a.w || a.id - b.id);
writeFileSync(out, JSON.stringify({ v: 1, finals: finals.map(x => x.id), evo, tms: tms.map(t => [t.code, t.move, t.price]),
  // por espécie: golpes naturais, melhores golpes, vitórias em 1.000 lutas
  sp: Object.fromEntries(sp.map(x => [x.id, [x.base.map(m => m.id), x.m.map(m => m.id), Math.round(x.w * 1000)]])), ab }));
writeFileSync(root + 'public/data/habilidades.json', JSON.stringify(HD));
const noFx = sp.filter(x => !x.ab); console.log(Object.keys(HD.p).length, 'habilidades escolhidas;', Object.keys(text).length, 'com efeito;', noFx.length, 'espécies sem efeito');
if (process.env.VER) console.log('sem efeito:', noFx.map(x => x.slug).join(', '));
console.log(finals.length, 'formas finais;', Object.keys(ab).length, 'habilidades indicadas,', new Set(Object.values(ab)).size, 'distintas');
const nm = id => S.index.find(r => r[0] === id)[1];
if (process.env.VER) { console.log(rank.slice(0, 30).map(x => `${nm(x.id)} ${(x.w * 100).toFixed(1)} ${x.ab} [${x.m.map(m => m.n).join(', ')}] base [${x.base.map(m => m.n).join(', ')}]`).join('\n'));
   }
