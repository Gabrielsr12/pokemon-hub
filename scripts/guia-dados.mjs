// v80 (2026-12-22): gera public/data/guia.json, os dados do Guia do Time (melhores golpes, força e evoluções de cada espécie).
// Rodar de novo se mudarem: as regras da batalha, data/golpes.json, as MTs/MOs (migração 0028) ou as evoluções.
//   node scripts/guia-dados.mjs [sets.json]
// sets.json (opcional) = data/random-battles/gen9/sets.json do Pokémon Showdown (MIT), só para a habilidade indicada nos jogos.
// Sem ele, as habilidades que já estão no guia.json são mantidas.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, J = f => JSON.parse(readFileSync(root + 'public/data/' + f, 'utf8'));
const S = { dict: J('dict.json'), index: J('index.json') }, chunks = J('chunks.json'), details = {};
for (const c of new Set(Object.values(chunks))) Object.assign(details, J(`details-${c}.json`));
const src = f => readFileSync(root + 'public/js/' + f, 'utf8');
const { Golpe, C } = await new Function('lazy', 'S', `${src('golpes.js')}\n${src('guia-calc.js')}\nreturn Golpe.load().then(() => ({ Golpe, C: GuideCalc }));`)(() => Promise.resolve(J('golpes.json')), S);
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
for (const x of sp) x.m = C.moveset(chart, x, x.base, tms.filter(t => t.who.has(x.id)).map(t => mv(t.move)), finals);
for (const x of sp) x.w = C.mean(C.row(chart, x, finals));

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

const rank = sp.slice().sort((a, b) => b.w - a.w || a.id - b.id);
writeFileSync(out, JSON.stringify({ v: 1, finals: finals.map(x => x.id), evo, tms: tms.map(t => [t.code, t.move, t.price]),
  // por espécie: golpes naturais, melhores golpes, vitórias em 1.000 lutas
  sp: Object.fromEntries(sp.map(x => [x.id, [x.base.map(m => m.id), x.m.map(m => m.id), Math.round(x.w * 1000)]])), ab }));
console.log(finals.length, 'formas finais;', Object.keys(ab).length, 'habilidades indicadas,', new Set(Object.values(ab)).size, 'distintas');
const nm = id => S.index.find(r => r[0] === id)[1];
if (process.env.VER) { console.log(rank.slice(0, 30).map(x => `${nm(x.id)} ${(x.w * 100).toFixed(1)} [${x.m.map(m => m.n).join(', ')}] base [${x.base.map(m => m.n).join(', ')}]`).join('\n'));
  console.log([...new Set(Object.values(ab))].map(i => S.dict.abilities[i].n).sort().join(', ')); }
