// ---------- battle
const B = { started:false, busy:false, phase:'idle', you:[], cpu:[], ay:null, ac:null, back:{}, item:null, bagOpen:false, gym:null, league:null, duel:null, tower:null, vil:null };
// oponentes da batalha livre: classe de treinador (sprite do Showdown) e cenário sorteados a cada partida
const FOES = [
  { spr: 'youngster', name: 'Jovem Léo' }, { spr: 'lass', name: 'Moça Bia' }, { spr: 'hiker', name: 'Montanhista Beto' },
  { spr: 'fisherman', name: 'Pescador Zé' }, { spr: 'swimmerf', name: 'Nadadora Lia' }, { spr: 'camper', name: 'Campista Davi' },
  { spr: 'picnicker', name: 'Campista Ana' }, { spr: 'acetrainer', name: 'Ás Rafa' }, { spr: 'acetrainerf', name: 'Ás Carla' },
  { spr: 'blackbelt', name: 'Faixa-preta Kenji' }, { spr: 'beauty', name: 'Beldade Luna' }, { spr: 'psychic', name: 'Médium Caio' },
  { spr: 'scientist', name: 'Cientista Otto' }, { spr: 'sailor', name: 'Marinheiro Gil' }, { spr: 'gentleman', name: 'Cavalheiro Hugo' },
  { spr: 'pokemaniac', name: 'Pokémaníaco Nico' }, { spr: 'psychicf', name: 'Médium Sol' }, { spr: 'scientistf', name: 'Cientista Vera' }];
const foe = () => B.gym ? `Líder ${GYMS[B.gym - 1].leader}` : B.league ? League.who(B.league.stage) : B.duel ? B.duel.nickname : B.tower ? Tower.foeName() : B.vil ? Vil.foeName() : B.foeT ? B.foeT.name : 'A CPU';
// v102: "X mandou" ou, quando o rival é uma dupla da história (foe.plural), "X mandaram"
const foeSent = () => `${foe()} ${B.vil && B.vil.story && Story.foe() && Story.foe().plural ? 'mandaram' : 'mandou'}`;
const foeShort = () => B.gym ? GYMS[B.gym - 1].leader : B.league ? LEAGUE[B.league.stage - 1].name : B.duel ? B.duel.nickname : B.tower ? Tower.foeName().split(' ').pop() : B.vil ? Vil.foeShort() : B.foeT ? B.foeT.name.split(' ').pop() : 'CPU';
const foeSpr = () => B.gym ? GYMS[B.gym - 1].spr : B.league ? LEAGUE[B.league.stage - 1].spr : B.tower ? Tower.foeSprite() : B.vil ? Vil.foeSprite() : B.foeT ? B.foeT.spr : 'unknown';
// imagem do oponente: sprite de treinador, ou o avatar do amigo no duelo
const foeImg = cls => B.duel ? ((cls === 'itr' ? avatarBody(B.duel.avatar, cls) : avatarImg(B.duel.avatar, cls)) || SPR.trainerImg('unknown', { cls })) : SPR.trainerImg(foeSpr(), { cls });
// v90: cenários pintados pelo Gabriel. A ruína é a Torre (o chefe continua no estádio da Liga); o vulcão desativado divide
// a partida livre (sorteio) e os duelos entre amigos com o campo de antes. No duelo quem decide é o número dele: a luta
// retomada (retomar.js) e o replay (duelos.js) mostram o mesmo lugar.
const BG_VULCAO = 'assets/cenarios/vulcao.webp', BG_RUINA = 'assets/cenarios/ruina.webp';
const duelVulcao = id => id ? Number(id) % 2 === 0 : Math.random() < .5;   // treino não tem número: sorteia
const duelBg = D => duelVulcao(D.id) ? BG_VULCAO : 'assets/pixellab/fundo-captura.png';
const whenIdle = async () => { while (B.busy) await new Promise(r => setTimeout(r, 120)); };
let backP = null;
const getBack = () => backP || (backP = lazy('data/back.json').catch(() => { backP = null; return {}; }));
const sleep = ms => new Promise(r => setTimeout(r, ms / (+$('#bspeed').value || 1)));
// v49: segue o aparelho OU a opção Reduzir animações / Modo economia das Configurações (config.js)
let reduced = Cfg.calm();
Cfg.on(() => { reduced = Cfg.calm(); });
function randomHand(n, exclude){
  const pool = S.index.filter(r => !r[6].includes('F') && S.front[r[0]] && !exclude.has(r[0]));
  const out = new Set(); while (out.size < n) out.add(pool[Math.floor(Math.random()*pool.length)][0]); return [...out];
}
// v73: IVs (0 a 31 por atributo) no lugar do 31 fixo; iv = os 6 IVs do Pokémon (ver js/ivs.js)
// v81: PS base 1 (Shedinja) é sempre 1 PS, como nos jogos, já que o Wonder Guard agora funciona
const lvStat = (b, i, L = 50, iv = 31) => i === 0 && b === 1 ? 1 : i === 0 ? Math.floor((2*b+iv)*L/100) + L + 10 : Math.floor((2*b+iv)*L/100) + 5;
// IV mínimo dos oponentes: líderes, Liga e andares altos da Torre vêm mais fortes
const cpuIv = () => IV.roll(B.gym ? Math.min(20, 4 + B.gym * 2) : B.league ? 20 : B.tower ? Math.min(24, B.tower.floor) : B.vil ? 6 : 0);
// golpes padrão: os 4 golpes de ataque mais recentes aprendidos por nível até o 50
async function baseMoves(id){
  const d = await getDetail(id);
  const set = (d.mvs.find(([, l]) => l.some(x => x[1] === 1)) || d.mvs[0] || ['', []])[1];
  const learned = set.filter(x => x[1] === 1 && x[2] <= 50).sort((a, b) => b[2] - a[2]).map(x => x[0]);
  // v74: até 3 golpes de dano + 1 golpe de estado que a batalha sabe fazer (paralisar, dormir, subir atributo...)
  await Golpe.load();
  const dmg = [], st = [];
  for (const m of learned) { const mv = S.dict.moves[m]; if (!mv || dmg.includes(m) || st.includes(m)) continue;
    if (mv.c !== 'status' && (mv.p || Golpe.FIXED[m])) { if (dmg.length < 4) dmg.push(m); }
    else if (mv.c === 'status' && !st.length && Golpe.usable({ id: m, ...mv })) st.push(m); }
  if (!dmg.length) dmg.push(33);
  const ids = st.length && dmg.length >= 2 ? [...dmg.slice(0, 3), st[0]] : dmg.slice(0, 4);
  return ids;
}
// v31: "over" são os golpes ensinados por MT/MO (4 posições, null = golpe padrão)
function applyMoves(ids, over){
  const out = ids.slice();
  if (Array.isArray(over)) over.forEach((m, i) => { if (m && S.dict.moves[m] && !out.includes(m)) { if (i < out.length) out[i] = m; else out.push(m); } });
  return out.slice(0, 4);
}
// it = item que ele segura (v83, segura.js): it0 é o dele, it é o que ainda vale nesta luta
async function fighter(id, lv = 50, over = null, iv = null, it = ''){
  const r = S.byId.get(id); const ids = applyMoves(await baseMoves(id), over);
  iv = iv || IV.roll(); await Hab.load(); const ab = Hab.of(id);
  const st = r[4].map((b, i) => lvStat(b, i, lv, iv[i]));
  return { id, base: id, ab, ab0: ab, it: it || '', it0: it || '', lv, iv, name: r[1], types: r[3], st, raw: r[4], hp: st[0], max: st[0], moves: ids.map(m => ({ id: m, ...S.dict.moves[m] })) };
}
// ----- v31: Mega Evolução e Dynamax (um dos dois por batalha, para cada lado)
const MAXNAME = { normal: 'Max Strike', fire: 'Max Flare', water: 'Max Geyser', electric: 'Max Lightning', grass: 'Max Overgrowth', ice: 'Max Hailstorm',
  fighting: 'Max Knuckle', poison: 'Max Ooze', ground: 'Max Quake', flying: 'Max Airstream', psychic: 'Max Mindstorm', bug: 'Max Flutterby',
  rock: 'Max Rockfall', ghost: 'Max Phantasm', dragon: 'Max Wyrmwind', dark: 'Max Darkness', steel: 'Max Steelspike', fairy: 'Max Starfall' };
function maxPower(p, t){
  const weak = t === 'fighting' || t === 'poison', T = weak ? [70, 75, 80, 85, 90, 95, 100] : [90, 100, 110, 120, 130, 140, 150];
  return p <= 40 ? T[0] : p <= 50 ? T[1] : p <= 60 ? T[2] : p <= 70 ? T[3] : p <= 100 ? T[4] : p <= 140 ? T[5] : T[6];
}
const maxMove = m => ({ ...m, n: MAXNAME[m.t] || 'Max Strike', p: maxPower(m.p || 50, m.t), a: null, max: true, orig: m.n });
const megasOf = sp => (S.index || []).filter(r => r[2] === sp && r[0] !== sp && /-mega(-[xyz])?$|-primal$/.test(r[7]) && S.front[r[0]]);
const gmaxOf = sp => (S.index || []).find(r => r[2] === sp && /-gmax$/.test(r[7]) && S.front[r[0]]);
const megaLabel = r => /-primal$/.test(r[7]) ? 'REVERSÃO PRIMITIVA' : `MEGA EVOLUIR${/-mega-([xyz])$/.test(r[7]) ? ' ' + r[7].slice(-1).toUpperCase() : ''}`;
const megaName = (f, r) => /-primal$/.test(r[7]) ? `${f.name} Primitivo` : `Mega ${f.name}${/-mega-([xyz])$/.test(r[7]) ? ' ' + r[7].slice(-1).toUpperCase() : ''}`;
const sideEl = side => side === 'you' ? $('#bmy') : $('#bmc');
async function gimmickFx(side, col){
  Replay.rec.add('g', side, col);
  const img = sideEl(side);
  Music.fx('shiny'); FX.flash(col, .7);
  if (!reduced) await img.animate([{ filter: 'brightness(1)' }, { filter: `brightness(0) invert(1) drop-shadow(0 0 18px ${col})`, offset: .4 }, { filter: `brightness(0) invert(1) drop-shadow(0 0 26px ${col})`, offset: .7 }, { filter: 'brightness(1)' }], { duration: 1100 }).finished.catch(() => {});
}
async function doMega(side, f, r){
  B.gmk[side] = 'mega';
  Hab.leave(f); const old = f.name; if (!f.orig) f.orig = { name: f.name, types: f.types, st: f.st, raw: f.raw, ab: f.ab, ab0: f.ab0 }; f.ab = f.ab0 = Hab.of(r[0]); f.mega = r[0]; f.id = r[0]; f.name = megaName(f, r); f.types = r[3]; f.raw = r[4];
  const st = r[4].map((b, i) => lvStat(b, i, f.lv, f.iv ? f.iv[i] : 31)); st[0] = f.max; f.st = st;
  say(`${side === 'cpu' ? `${foe()}: ` : ''}${old} está reagindo à Pedra-chave!`); log(`<strong>${esc(old)} Mega Evoluiu em ${esc(f.name)}!</strong>`);
  await gimmickFx(side, '#ffd34d');
  showMon(side, f); if (!reduced) PokeAnim.act(sideEl(side), 'win');
  say(`${old} Mega Evoluiu em ${f.name}!`); drawAll(); await sleep(900); f.pend = true; await Hab.enter();
}
async function doDmax(side, f){
  B.gmk[side] = 'dmax';
  const g = gmaxOf(f.base);
  f.dmax = 3; f.gmax = g ? g[0] : 0; f.hp = f.hp * 2; f.max = f.max * 2;
  say(`${side === 'cpu' ? `${foe()}: ` : ''}${f.name} vai ${g ? 'Gigantamax' : 'Dynamax'}izar!`); log(`<strong>${esc(f.name)} ${g ? 'Gigantamaxizou' : 'Dynamaxizou'}!</strong> PS em dobro e Golpes Max por 3 turnos.`);
  await gimmickFx(side, '#ff3d6a');
  if (g) { f.id = g[0]; showMon(side, f); }
  sideEl(side).classList.add('dmax'); Replay.rec.add('d', side, 1); setHP(side, f); if (side === 'you') drawHand();
  drawAll(); await sleep(700);
}
function endDmax(side, f, quiet){
  if (!f || !f.dmax) return;
  f.dmax = 0; f.max = Math.round(f.max / 2); f.hp = Math.min(f.max, Math.ceil(f.hp / 2));
  if (f.gmax) { f.id = f.mega || f.base; f.gmax = 0; }
  const img = sideEl(side); img.classList.remove('dmax'); Replay.rec.add('d', side, 0);
  if (!quiet) { if ((side === 'you' ? B.ay : B.ac) === f) { showMon(side, f); } log(`${esc(f.name)} voltou ao tamanho normal.`); }
}
// fim da partida: tudo volta ao normal (a Liga usa as mesmas cartas na luta seguinte)
function resetGimmicks(){
  for (const [side, team] of [['you', B.you], ['cpu', B.cpu]]) for (const f of team || []) {
    if (f.dmax) endDmax(side, f, true);
    Golpe.clearVolatile(f); Hab.clear(f); f.fainted = false;
    if (f.orig) { Object.assign(f, f.orig); f.id = f.base; f.mega = 0; delete f.orig; }
  }
  ['#bmy', '#bmc'].forEach(s => $(s).classList.remove('dmax')); Hab.reset();
}
// golpes ensinados com MT/MO no time de um treinador (duelo e Torre). Sem a migração 0028, vem vazio.
const TMV = new Map();
// v87: def = o time que defende (igual ao de ataque quando não há um separado, ou sem a migração 0060)
async function teamMoves(pid, def){
  if (!pid || !Rank.online) return [];
  const key = (def ? 'd:' : '') + pid;
  if (TMV.has(key) && Date.now() - TMV.get(key).t < 30000) return TMV.get(key).v;
  let v = [];
  try { const r = await Rank.rpc(def ? 'pokehub_team_defense' : 'pokehub_team_moves', { p_profile: pid }); v = Array.isArray(r) ? r : []; }
  catch (e) { v = def && /function|404|PGRST202/i.test(String(e && e.message)) ? await teamMoves(pid) : []; }
  TMV.set(key, { t: Date.now(), v }); return v;
}
// a CPU usa o seu truque uma vez: Mega se o Pokémon tiver, senão Dynamax no último Pokémon
async function cpuGimmick(){
  if (B.gmk.cpu || !B.ac || B.ac.hp <= 0) return;
  const m = megasOf(B.ac.base);
  if (m.length) return doMega('cpu', B.ac, m[Math.floor(Math.random() * m.length)]);
  if (alive(B.cpu).length === 1 && (B.gym || B.league || B.tower || B.duel || B.vil || Math.random() < .6)) return doDmax('cpu', B.ac);
}
const eff = (mt, types) => types.reduce((m, t) => m * (S.dict.chart[mt]?.[t] ?? 1), 1);
function damage(a, d, mv, roll = true, o = {}){
  // v81: habilidades, clima e terreno entram por aqui (contas em habilidades.js)
  const x = Hab.calc(a, d, mv, o), e = x.e;
  // v74: dano fixo (Super Fang, Night Shade...)
  const fx = !mv.max && Golpe.FIXED[mv.id];
  if (fx) return { dmg: e === 0 ? 0 : fx === 'half' ? Math.max(1, Math.floor(d.hp / 2)) : fx === 'level' ? (a.lv || 50) : fx, e: e === 0 ? 0 : 1, crit: false, x };
  if (!mv.p) return { dmg: 0, e, crit: false, x };
  const phys = mv.c === 'physical' || (mv.max && mv.c === 'status');
  const critRate = [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, x.crit)];
  const isCrit = roll && !x.noCrit && Math.random() < critRate;
  // crítico ignora o que ajuda o defensor e o que atrapalha o atacante
  const sa = x.uA ? Golpe.stages() : a.stg || Golpe.stages(), sd = x.uD ? Golpe.stages() : d.stg || Golpe.stages();
  const ka = phys ? 'atk' : 'spa', kd = phys ? 'def' : 'spd';
  const A = (phys ? a.st[1] : a.st[3]) * Golpe.mult(isCrit ? Math.max(0, sa[ka]) : sa[ka]) * x.atk;
  const D = (phys ? d.st[2] : d.st[4]) * Golpe.mult(isCrit ? Math.min(0, sd[kd]) : sd[kd]) * x.def;
  const base = Math.floor(Math.floor(Math.floor(2*(a.lv || 50)/5 + 2) * (mv.p * x.pow) * A / D) / 50) + 2;
  const stab = x.stab;
  const burn = phys && a.status === 'brn' && x.burn ? .5 : 1;
  const crit = isCrit ? x.critX : 1;
  const rnd = roll ? 0.85 + Math.random() * 0.15 : 0.925;
  return { dmg: e === 0 ? 0 : Math.max(1, Math.floor(base * stab * e * crit * rnd * burn * x.fin)), e, crit: isCrit, x };
}
function pickMove(a, d){
  if (a.charging) return a.charging;
  const own = a.moves.filter(m => Hab.can(a, m));
  const value = m => {
    if (a.dmax) return damage(a, d, maxMove(m), false).dmg;
    const i = Golpe.info(m), acc = (m.a ?? 100) / 100;
    if (m.c !== 'status') {
      let v = Math.min(d.hp, damage(a, d, m, false, { pr: Hab.prio(a, d, m) }).dmg) * acc * (i.minH ? Hab.on(a) === 'skilllink' ? i.maxH : (i.minH + i.maxH) / 2 : 1);
      if (Golpe.SEMI[m.id] || Golpe.CHARGE[m.id]) v *= .6;
      if (Golpe.RECHARGE.has(m.id) && v < d.hp) v *= .6;
      if (Golpe.SELFKO.has(m.id)) v = alive(B.cpu).length > 1 && a.hp < a.max * .3 ? v : 0;
      if (i.drain < 0) v *= .9;
      return v;
    }
    if (Held.choice(a)) return 0;
    // estado: vale mais no começo da luta e quando o alvo ainda está bem
    const keep = d.hp / d.max;
    if (Golpe.PROTECT.has(m.id)) return a.protChain ? 0 : d.charging ? a.max * .5 : 0;
    if (m.id === Golpe.REST) return a.hp < a.max * .35 && !a.status ? a.max * .5 : 0;
    if (i.target !== 7 && i.target !== 13 && i.cat !== 3 && (Hab.calc(a, d, m, { pr: Hab.prio(a, d, m) }).block || Hab.is(d, 'magicbounce') || Hab.prankBlock(a, d, m))) return 0;
    if (i.cat === 1 || i.cat === 5) {
      if (i.ail === 6) return d.conf ? 0 : d.max * .2 * keep * acc;
      const st = m.id === Golpe.TOXIC ? 'tox' : Golpe.AIL[i.ail];
      if (st) return d.status || Golpe.immune(st, d, m) || Hab.noStatus(d, st, a) || Golpe.powderBlocked(m, d) || eff(m.t, d.types) === 0 && m.t === 'electric' ? 0 : d.max * (st === 'slp' ? .4 : .3) * keep * acc;
      if (i.ail === 8) return d.trap ? 0 : d.max * .12 * keep;
      if (i.ail === 18) return d.seed || d.types.includes('grass') ? 0 : d.max * .2 * keep;
      return 0;
    }
    if (i.cat === 3) return a.hp < a.max * .5 ? a.max * (i.heal / 100) : 0;
    if (i.cat === 2) {
      const self = i.target === 7 || i.target === 13, f = self ? a : d, sum = i.stats.reduce((x, [id, n]) => x + n * (self ? 1 : -1), 0);
      const room = i.stats.every(([id, n]) => { const k = Golpe.SK[id], v = (f.stg || Golpe.stages())[k]; return n > 0 ? v < 6 : v > -6; });
      return room && sum > 0 ? a.max * .12 * sum * keep / Math.max(1, ((a.stg || {}).atk || 0) + 1) : 0;
    }
    return 0;
  };
  const scored = own.map(m => ({ m, v: value(m) })).sort((x, y) => y.v - x.v);
  return Math.random() < 0.8 ? scored[0].m : scored[Math.floor(Math.random() * scored.length)].m;
}
function log(html){ const l = $('#blog'); l.insertAdjacentHTML('beforeend', `<div>${html}</div>`); l.scrollTop = l.scrollHeight; }
function say(t){ $('#bmsg').textContent = t; Replay.rec.say(t); }
const hpCol = p => p > 50 ? 'var(--good)' : p > 20 ? 'var(--warn)' : 'var(--bad)';
function setHP(side, f){
  const pct = Math.max(0, f.hp / f.max * 100); const bar = $(side === 'you' ? '#bhpy' : '#bhpc');
  bar.style.width = pct + '%'; bar.style.background = hpCol(pct);
  if (side === 'you') $('#bhpny').textContent = `${Math.max(0, f.hp)} / ${f.max}`;
  hudFx(side, f);
}
// v74: estado (PAR, SONO...), confusão, golpe carregando e atributos alterados no HUD
function hudFx(side, f){
  if (f) Replay.rec.hp(side, f);
  const el = $(side === 'you' ? '#bfxy' : '#bfxc'); if (!el || !f) return;
  const S2 = typeof Golpe !== 'undefined' ? Golpe : null; if (!S2) return;
  const st = f.status && S2.ST[f.status], g = f.stg || {}, bits = [];
  if (f.iv) bits.push(IV.badge(f.iv, side === 'you' ? 'role="button" tabindex="0" data-ivs' : ''));   // v106: ao lado da habilidade; na 1ª linha, cortava o nome e o nível no celular
  if (f.ab) bits.push(`<button type="button" class="ha-tag" data-ha="${side}" title="Habilidade: ${esc(Hab.text(f.ab))}">${esc(Hab.name(f.ab))}</button>`);
  if (f.it) bits.push(`<button type="button" class="ha-tag sg-tag" data-ha="${side}" title="Item: ${esc(Held.text(f.it))}">${esc(Held.name(f.it))}</button>`);
  if (st) bits.push(`<b class="gp-tag" style="--c:${st.c}" title="${esc(f.name)} está ${st.n}">${st.tag}</b>`);
  if (f.conf) bits.push('<b class="gp-tag" style="--c:#ff8ad8" title="Confuso">CONF</b>');
  if (f.seed) bits.push('<b class="gp-tag" style="--c:#5cc85c" title="Semente">SEM</b>');
  if (f.trap) bits.push('<b class="gp-tag" style="--c:#c08a5a" title="Preso">PRESO</b>');
  if (f.semi) bits.push(`<b class="gp-tag" style="--c:#8a7a5a">${({ dig: 'NA TERRA', fly: 'NO CÉU', dive: 'NA ÁGUA', ghost: 'SUMIU' })[f.semi]}</b>`);
  else if (f.charging) bits.push('<b class="gp-tag" style="--c:#c9a23a">CARREGANDO</b>');
  if (f.recharge) bits.push('<b class="gp-tag" style="--c:#7a7a8a">RECARGA</b>');
  for (const k of ['atk', 'def', 'spa', 'spd', 'spe', 'acc', 'eva']) if (g[k]) bits.push(`<i class="gp-stg ${g[k] > 0 ? 'up' : 'dn'}">${S2.SHORT[k]} ${g[k] > 0 ? '+' : ''}${g[k]}</i>`);
  el.innerHTML = bits.join('');
}
const alive = team => team.filter(f => f.hp > 0);

// fan of cards
function drawHand(){
  const n = B.you.length, mid = (n - 1) / 2, narrow = innerWidth < 620;
  const spread = narrow ? 44 : 118, rot = narrow ? 6 : 8;
  const pickable = f => B.item ? !B.busy && canUse(B.item, f) : f.hp > 0 && f !== B.ay && !B.busy && (B.phase === 'pick' || B.phase === 'move');
  $('#bhand').classList.toggle('locked', B.busy || B.phase === 'over');
  $('#bhand').innerHTML = B.you.map((f, i) => {
    const o = i - mid, pct = f.hp / f.max * 100;
    const label = f.hp <= 0 ? '<span class="res" style="background:var(--bad)">FORA</span>' : f === B.ay ? '<span class="res" style="background:var(--good)">EM CAMPO</span>' : f.adv ? '<span class="res gn-adv">VANTAGEM</span>' : '';
    return `<button class="pcard${f.hp <= 0 ? ' ko' : ''}${f === B.ay ? ' onfield' : ''}${B.item && pickable(f) ? ' target' : ''}" data-b="${i}" ${pickable(f) ? '' : 'disabled'}
      style="--x:${o * spread}px;--y:${Math.abs(o) ** 1.6 * 9}px;--r:${o * rot}deg;--z:${i + 1}" aria-label="${esc(f.name)}, ${f.hp} de ${f.max} PS${f.adv ? ', vantagem contra o oponente' : ''}">
      ${label}<div class="art"><img src="${S.front[f.id]}" alt=""></div>
      <span class="nm">${esc(f.name)}</span><span class="types">${f.types.map(typeTag).join('')}</span><span class="tmini">${f.types.map(t => `<i style="background:${tcol(t)}">${esc((TYPE_PT[t]||t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').slice(0,3).toUpperCase())}</i>`).join('')}</span>
      <div class="hp"><i style="width:${Math.max(0, pct)}%;background:${hpCol(pct)}"></i></div>
      <div class="st"><span>PS <b>${Math.max(0, f.hp)}/${f.max}</b></span><span>Vel <b>${f.st[5]}</b></span><span>Atq <b>${f.st[1]}</b></span><span>At.E <b>${f.st[3]}</b></span></div></button>`;
  }).join('');
}
function drawTeams(){
  const balls = team => team.map(f => `<span class="ball${f.hp <= 0 ? ' gone' : ''}" title="${esc(f.name)}"></span>`).join('');
  $('#bteamy').innerHTML = balls(B.you);
  $('#bteamc').innerHTML = B.cpu.map(f => `<span class="ball${f.hp <= 0 ? ' gone' : ''}"></span>`).join('');
}
function drawMoves(){
  const box = $('#bmoves');
  if (B.phase !== 'move' || !B.ay || !B.ac) { box.innerHTML = ''; return; }
  const gm = !B.gmk.you && !B.ay.dmax ? [...(B.ay.mega ? [] : megasOf(B.ay.base).map(r => `<button class="gbtn mega" data-g="mega" data-f="${r[0]}" ${B.busy ? 'disabled' : ''}><i aria-hidden="true"></i>${megaLabel(r)}</button>`)),
    `<button class="gbtn dmax" data-g="dmax" ${B.busy ? 'disabled' : ''}><i aria-hidden="true"></i>${gmaxOf(B.ay.base) ? 'GIGANTAMAX' : 'DYNAMAX'}</button>`] : [];
  const tag = B.ay.dmax ? `<div class="gmk on">${B.ay.gmax ? 'GIGANTAMAX' : 'DYNAMAX'}: ${B.ay.dmax} ${B.ay.dmax > 1 ? 'TURNOS' : 'TURNO'}</div>` : B.gmk.you ? '' : '';
  box.innerHTML = (gm.length ? `<div class="gmk">${gm.join('')}</div>` : tag) + B.ay.moves.map((m0, i) => {
    const m = B.ay.dmax ? maxMove(m0) : m0;
    const isSt = m.c === 'status' && !m.max;
    const x = Hab.calc(B.ay, B.ac, m, { pr: Hab.prio(B.ay, B.ac, m) }), e = x.e, stab = x.stab > 1, locked = !Hab.can(B.ay, m0);
    const hint = isSt ? ['Estado', 'var(--muted)'] : e === 0 ? [x.block && x.block !== 'campo' ? 'Barrado: ' + Hab.name(x.block) : 'Sem efeito', 'var(--muted)'] : e > 1 ? ['Super efetivo', 'var(--good)'] : e < 1 ? ['Pouco efetivo', 'var(--warn)'] : ['Normal', 'var(--muted)'];
    const dsc = m.max ? '' : Golpe.desc(m);
    return `<button class="mbtn" data-m="${i}" style="--mt:${tcol(x.t)}" ${B.busy || locked ? 'disabled' : ''}><strong>${esc(m.n)}</strong>
      <span class="mi">${typeTag(x.t)}<span class="num">${isSt ? 'Estado' : m.p ? `Poder ${m.p}${stab ? x.stab === 2 ? ' ×2' : ' ×1,5' : ''}` : 'Dano fixo'}</span><span class="num">Prec. ${m.a != null ? m.a + '%' : '—'}</span>${isSt ? '' : `<span class="hint${e === 1 ? ' n' : ''}" style="color:${hint[1]}">${hint[0]}</span>`}</span>${dsc ? `<span class="gp-d">${esc(dsc)}</span>` : ''}</button>`;
  }).join('');
}
// itens da Bag na batalha: escolher o item, depois a carta; gasta o turno
// v92: a Mochila de Batalha aumenta o estoque, mas cada luta continua com até 10 de cada item
const ITEM_FIGHT = 10, itemsLeft = k => Math.min(Bag.count(k), ITEM_FIGHT - ((B.used && B.used[k]) || 0));
const canUse = (k, f) => { const it = ITEMS[k]; return !!it && (it.revive ? f.hp <= 0 : f.hp > 0 && f.hp < f.max); };
function drawItems(){
  const box = $('#bitems');
  if (B.phase !== 'move' || !B.ay || !B.ac || (B.busy && !B.item)) { box.innerHTML = ''; return; }
  if (B.item) {
    const it = ITEMS[B.item];
    box.innerHTML = `<div class="ipick"><span class="iico" aria-hidden="true">${it.icon}</span><span>${esc(it.pix)}: ESCOLHA O POKÉMON NO DISCO</span><button class="btn" data-icancel>Cancelar</button></div>`;
    return;
  }
  if (!B.bagOpen) {
    box.innerHTML = `<button class="ibtn bagbtn" data-bag ${B.busy ? 'disabled' : ''}><span class="iico" aria-hidden="true">${BAG_ICON}</span>BOLSA <b>${ITEM_KEYS.reduce((a, k) => a + itemsLeft(k), 0)}</b></button>`;
    return;
  }
  box.innerHTML = `<div class="ilist">${ITEM_KEYS.map(k => { const it = ITEMS[k], n = itemsLeft(k);
    return `<button class="ibtn" data-it="${k}" ${n ? '' : 'disabled'} title="${esc(it.desc)}"><span class="iico" aria-hidden="true">${it.icon}</span><span class="inm">${esc(it.pix)}</span><b>x${n}</b></button>`; }).join('')}
    <button class="ibtn iclose" data-bag>FECHAR</button></div>`;
}
$('#bitems').addEventListener('click', e => {
  if (B.busy) return;
  if (e.target.closest('[data-icancel]')) { B.item = null; Music.blip(330, .05); drawAll(); return; }
  if (e.target.closest('[data-bag]')) { B.bagOpen = !B.bagOpen; Music.blip(B.bagOpen ? 880 : 440, .05); drawAll(); return; }
  const b = e.target.closest('[data-it]'); if (!b || b.disabled) return;
  const k = b.dataset.it;
  if (!B.you.some(f => canUse(k, f))) { Music.fx('nope'); say(ITEMS[k].revive ? 'Nenhum Pokémon seu desmaiou.' : 'Seus Pokémon estão com os PS cheios.'); return; }
  B.item = k; Music.blip(880, .05); say(`Em qual Pokémon você vai usar ${ITEMS[k].name}?`); drawAll();
});
async function useItem(f){
  const k = B.item, it = ITEMS[k]; if (!it || !canUse(k, f) || itemsLeft(k) < 1) return;
  B.busy = true; B.item = null; B.bagOpen = false; drawAll();
  try { await Bag.use(k); (B.used = B.used || {})[k] = (B.used[k] || 0) + 1; Replay.rec.turn(); }
  catch (e) { Music.fx('nope'); say(/sem item/.test(e.message || '') ? `Você não tem mais ${it.name}.` : 'Sem conexão com o servidor. O item não foi gasto.'); B.busy = false; drawAll(); return; }
  Keep.mark({ k: 'i', it: k, i: B.you.indexOf(f) });
  await applyItem(k, f);
}
// o efeito do item já gasto (separado para o duelo retomado, retomar.js)
async function applyItem(k, f){
  const it = ITEMS[k]; B.busy = true;
  const before = Math.max(0, f.hp);
  f.hp = it.revive ? Math.max(1, Math.floor(f.max * it.revive)) : Math.min(f.max, f.hp + (it.heal || Math.max(1, Math.floor(f.max * it.pct))));
  if (it.revive) { f.fainted = false; f.status = null; Replay.rec.add('u', 'you', B.you.indexOf(f)); }
  Music.fx('item');
  if (f === B.ay) { setHP('you', f); if (!reduced) $('#bmy').animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2.2) drop-shadow(0 0 8px #9ff0cc)' }, { filter: 'brightness(1)' }], { duration: 800 }); }
  say(it.revive ? `${f.name} voltou para a luta com ${f.hp} PS!` : `${f.name} recuperou ${f.hp - before} PS!`);
  log(`Você usou ${esc(it.name)} em ${esc(f.name)}: ${it.revive ? `voltou para a luta com ${f.hp} PS.` : `+${f.hp - before} PS.`}`);
  drawAll(); await sleep(1000);
  await attack(B.ac, B.ay, pickMove(B.ac, B.ay), 'cpu');
  await afterTurn();
}
function drawAll(){
  drawHand(); drawTeams(); drawMoves(); drawItems();
  const p = $('#bprompt');
  p.textContent = B.item ? `Toque na carta que vai receber ${ITEMS[B.item].name}.`
    : B.phase === 'pick' ? (B.ay ? 'Seu Pokémon desmaiou. Escolha a próxima carta da sua mão.' : 'Escolha uma carta da sua mão para mandar ao campo.')
    : B.phase === 'move' && !B.busy ? `O que ${B.ay.name} vai fazer? Ataque, use um item da BOLSA ou troque de carta (gasta o turno).` : '';
  $('#bround').textContent = `${B.league ? `Liga ${B.league.stage}/5 · ` : ''}Seus Pokémon: ${alive(B.you).length} de ${B.you.length} · ${B.gym || B.league ? foe() : B.duel ? B.duel.nickname : B.foeT ? B.foeT.name : 'CPU'}: ${alive(B.cpu).length} de ${B.cpu.length}`;
  btUi();
}
function showMon(side, f){
  const img = side === 'you' ? $('#bmy') : $('#bmc');
  img.getAnimations().forEach(a => a.cancel()); img.style.opacity = '';
  if (f.hp > 0) f.fainted = false;
  Replay.rec.mon(side, f);
  img.classList.remove('faint', 'hit');
  if (side === 'you') { const bk = B.back[f.id]; img.src = bk || S.front[f.id]; img.dataset.flip = bk ? '' : '1'; img.style.transform = bk ? '' : 'scaleX(-1)'; $('#bny').textContent = f.name; $('#blvy').textContent = `Nv. ${f.lv || 50}`; }
  else { img.src = S.front[f.id]; img.dataset.flip = ''; img.style.transform = ''; $('#bnc').textContent = f.name; $('#blvc').textContent = `Nv. ${f.lv || 50}`; }
  img.hidden = false; $(side === 'you' ? '#bhy' : '#bhc').hidden = false; setHP(side, f);
  PokeAnim.attach(img, f.id, { back: side === 'you' && !!B.back[f.id], dir: side === 'you' ? -1 : 1 });
}
async function sendOut(side, f){ Golpe.clearVolatile(f); Hab.leave(f); f.pend = true; Replay.rec.ball = true; showMon(side, f); if (!reduced) await FX.throwBall(side, side === 'you' ? $('#bmy') : $('#bmc')); }
// v103: a luta não carregou. Nada foi perdido: a Torre, a Liga e o duelo continuam abertos no servidor
function loadFailed(run, e){
  B.failed = run; B.busy = false; B.item = null; B.you = []; B.cpu = []; B.ay = B.ac = null;
  drawAll(); $('#bprompt').textContent = ''; say('A luta não carregou.');
  const out = B.gym ? 'Voltar ao mapa' : B.tower ? 'Voltar à Torre' : B.duel && !B.duel.cup ? 'Voltar aos amigos' : B.vil ? B.vil.story ? 'Voltar à história' : 'Voltar ao mapa' : '';
  const note = B.league ? ' Suas vitórias nesta Liga continuam valendo.' : B.tower ? ' A sua subida está guardada.' : B.duel && B.duel.id ? ' O duelo continua aberto por até 3 horas.' : '';
  const f = $('#bfinal'); f.hidden = false;
  f.innerHTML = `<div class="final"><h2 style="color:var(--bad)">A luta não carregou</h2><span>${/ginasio bloqueado/.test(e && e.message || '') ? 'O servidor ainda não registrou a insígnia do ginásio anterior. Vença aquele ginásio de novo.' : 'A internet falhou ou está muito lenta.'}${note}</span>
    <div class="fbtns"><button class="btn primary" id="bretry">Tentar de novo</button>${out ? `<button class="btn" id="bleave">${out}</button>` : ''}</div></div>`;
  $('#bretry').addEventListener('click', () => { if (!B.busy) { TMV.clear(); newMatch(); } });
  const l = $('#bleave'); if (l) l.addEventListener('click', () => $('#bnew').click());
}
async function newMatch(){
  if (!S.dict) return;
  // v12: cada partida tem um número; se outra começar no meio (duas entradas seguidas), esta para e não entra duas vezes
  const run = B.run = (B.run || 0) + 1, stale = () => run !== B.run;
  B.started = true; B.busy = true; B.phase = 'idle'; B.ay = B.ac = null; B.item = null; B.bagOpen = false; B.used = {}; B.gmk = { you: null, cpu: null }; Hab.reset();
  ['#bmy', '#bmc'].forEach(s => $(s).classList.remove('dmax'));
  ['#bmc', '#bmy', '#bhc', '#bhy'].forEach(s => $(s).hidden = true);
  $('#bfinal').hidden = true; $('#blog').innerHTML = ''; $('#bmoves').innerHTML = ''; say('Embaralhando as cartas…');
  const g = B.gym ? GYMS[B.gym - 1] : null, L = B.league ? LEAGUE[B.league.stage - 1] : null, D = B.duel, TW = B.tower, VL = B.vil;
  B.free = !g && !L && !D && !TW && !VL;
  B.foeT = g || L || D || TW || VL ? null : FOES[Math.floor(Math.random() * FOES.length)];
  $('#bfoe').innerHTML = foeImg('foespr') + `<span>${esc(pixTxt(foeShort()))}</span>`;
  SPR.setBg($('#bfield'), g ? 'assets/pixellab/fundo-ginasio.png' : L || (TW && Tower.boss(TW.floor)) ? 'assets/pixellab/fundo-liga.png' : VL && VL.story && Story.foe() && Story.foe().bg ? Story.foe().bg : D ? duelBg(D) : VL ? 'assets/pixellab/fundo-captura.png' : TW ? BG_RUINA : Math.random() < .5 ? BG_VULCAO : 'assets/pixellab/fundo-batalha.png');
  $('#bnew').textContent = g ? 'Mapa dos ginásios' : L ? 'Desistir da Liga' : D ? D.cup ? 'Sair da luta da Copa' : 'Voltar aos amigos' : TW ? 'Desistir da Torre' : VL ? (VL.story ? 'Voltar à história' : 'Voltar ao mapa') : 'Nova partida'; delete $('#bnew').dataset.armed;
  let you, cpu, back;
  // v103: se a internet cai (ou demora demais) aqui, a tela oferece tentar de novo em vez de ficar presa em "Embaralhando"
  const build = async () => {
    if (L) {
      // Liga: as mesmas 5 cartas nas 5 lutas, sem curar (a vida e os desmaios continuam)
      if (!B.league.you) B.league.you = await Promise.all(B.league.hand.map(id => fighter(id, League.YOU_LV)));
      const ci = League.team(B.league.stage, new Set(B.league.hand));
      [cpu, back] = await Promise.all([Promise.all(ci.map(id => fighter(id, L.lv, null, cpuIv()))), getBack()]); you = B.league.you;
    } else if (TW) {
      // Torre: o time de batalha (curado a cada andar) contra a CPU do andar
      const ex = new Set(TW.team.map(c => c.species)), ci = Tower.team(TW.floor, ex);
      [you, cpu, back] = await Promise.all([Tower.fighters(), Promise.all(ci.map(id => fighter(id, Tower.cpuLv(TW.floor), null, cpuIv()))), getBack()]);
    } else if (VL) {
      // v36: Equipe Eclipse (o seu lado são 5 cartas sorteadas, como na batalha livre)
      // v78: no capítulo 3 da história o seu lado é o time de batalha (Story.fighters); v101: contra o Ravi e o Dr. Vulto do capítulo 2, cartas no nível deles, com vantagem
      const vt = Vil.team(), own = VL.story ? await Story.fighters() : null, yi = own ? [] : randomHand(5, new Set(vt.list));
      [you, cpu, back] = await Promise.all([own || Promise.all(yi.map(id => fighter(id))), Promise.all(vt.list.map(id => fighter(id, vt.lv, null, cpuIv()))), getBack()]);
    } else if (D) {
      const [mm, tm] = await Promise.all([teamMoves(Rank.me && Rank.me.id), teamMoves(D.opp, true)]);
      // v103: se a internet caiu quando o duelo abriu, os números dos Pokémon (e os IVs) chegam agora
      const fit = (l, sp) => l.length === sp.length && l.every((x, i) => x.species === sp[i]) ? l.map(x => x.id) : null;
      if (!D.myC) D.myC = fit(mm, D.my); if (!D.theirC) D.theirC = fit(tm, D.their);
      const ov = (list, i, sp) => list[i] && list[i].species === sp ? list[i].moves : null, hd = (list, i, sp) => list[i] && list[i].species === sp ? list[i].held : '';
      // v75: IVs fixos do PC de cada dono (antes da v75: uma semente por jogador e espécie)
      const ivAt = (cs, i, key) => cs && cs[i] ? IV.ofCatch(cs[i]) : IV.ofKey(key);
      [you, cpu, back] = await Promise.all([Promise.all(D.my.map((id, i) => fighter(id, 50, ov(mm, i, id), ivAt(D.myC, i, `${Rank.me && Rank.me.id}:${id}`), hd(mm, i, id)))), Promise.all(D.their.map((id, i) => fighter(id, 50, ov(tm, i, id), ivAt(D.theirC, i, `${D.opp}:${id}`), hd(tm, i, id)))), getBack()]);
    } else {
      if (g) {
        // v85: o time do líder vem primeiro; a sua mão é montada em cima dele (2 cartas com vantagem de tipo e IVs maiores)
        const gn = B.gym; cpu = await Promise.all(Gym.team(gn, new Set()).map(id => fighter(id, Gym.level(gn), null, cpuIv())));
        [you, back] = await Promise.all([Gym.hand(gn, cpu), getBack()]);
        if (!stale()) await Gym.serverStart(gn);
      } else {
        const yi = randomHand(5, new Set()), ci = randomHand(5, new Set(yi));
        [you, cpu, back] = await Promise.all([Promise.all(yi.map(id => fighter(id))), Promise.all(ci.map(id => fighter(id, 50, null, cpuIv()))), getBack()]);
      }
    }
  };
  let timer; const slow = new Promise((_, no) => { timer = setTimeout(() => no(new Error('demorou demais')), 20000); });
  try { await Promise.race([build(), slow]); }
  catch (e) { console.warn('batalha', e.message); if (!stale()) loadFailed(run, e); return; }
  finally { clearTimeout(timer); }
  if (stale()) return;
  B.you = you; B.cpu = cpu; B.back = back; Replay.rec.start();
  if (g) { /* o servidor já abriu a luta em build() */ } else if (L) League.stageStart(); else if (D) { Duel.stageStart(); Keep.mark(); } else if (TW) Tower.stageStart(); else if (!VL) Market.battleStart();
  say(g ? `${foe()}: “${g.q}”` : L ? `${foe()} quer batalhar!` : D ? D.train ? D.info.self ? 'Teste da sua defesa!' : `Treino contra o time de ${D.nickname}!` : D.cup ? `Copa dos Amigos: ${D.nickname} quer batalhar!` : `Duelo: ${D.nickname} quer batalhar!` : TW ? `Torre, andar ${TW.floor}: ${foe()} quer batalhar!` : VL ? (VL.story ? `Modo História: ${foe()} desafia você!` : `A ${foe()} quer batalhar! (round ${VL.round} de 3)`) : 'Uma batalha vai começar!');
  if (!reduced && !(VL && VL.vid)) await FX.intro({ cpu: foeImg('itr'), cpuName: g ? g.leader : L ? `${L.title} ${L.name}` : D ? D.nickname : TW || VL ? foe() : B.foeT.name, you: Rank.me ? avatarBody(Rank.me.avatar, 'itr') : '', youName: Rank.me ? Rank.me.nickname : 'Você' });
  if (stale()) return;
  B.ac = g ? Gym.next(B.cpu) : B.cpu[Math.floor(Math.random() * B.cpu.length)]; say(`${foeSent()} ${B.ac.name}!`); await sendOut('cpu', B.ac);
  if (stale()) return;
  log(`<strong>${g ? `Ginásio ${B.gym} · ${esc(g.city)}!` : L ? `Liga Pokémon · luta ${B.league.stage} de 5!` : D ? `${D.cup ? 'Copa dos Amigos' : D.train ? 'Treino' : 'Duelo'} contra ${D.train && D.info.self ? 'a sua defesa' : `o time de ${esc(D.nickname)}`}!${D.train ? ' Não vale pontos.' : ''}` : TW ? `Torre de Batalha · andar ${TW.floor}${Tower.boss(TW.floor) ? ' · CHEFE' : ''}!` : VL ? (VL.story ? `Modo História · parte ${VL.story}!` : `Equipe Eclipse · round ${VL.round} de 3!`) : 'Nova partida!'}</strong> ${esc(foeSent())} ${esc(B.ac.name)} para o campo.`);
  if (g) log(Gym.advLine());
  if (VL && VL.story) { const t = Story.handLine(); if (t) log(t); }
  if (B.you.every(f => f.iv)) log(`IVs da sua mão: ${B.you.map(f => `${esc(f.name)} <span class="iv-t ${IV.grade(f.iv).c}">${IV.grade(f.iv).n}</span>`).join(' · ')}. Toque no <b>IV</b> do seu Pokémon para ver os detalhes.`);
  if (L && B.league.stage > 1) log(`Seus Pokémon continuam com a vida da luta anterior: ${B.you.map(f => `${esc(f.name)} ${Math.max(0, f.hp)}/${f.max}`).join(' · ')}.`);
  say(`${foeSent()} ${B.ac.name}! Escolha o seu Pokémon.${B.you.some(f => f.adv) ? ' A ★ marca quem tem vantagem.' : ''}`);
  B.busy = false; B.phase = 'pick'; Keep.mark(); drawAll();
}
$('#bnew').addEventListener('click', () => {
  if (B.busy) return;
  if (B.tower && B.failed === B.run) { B.tower = null; Tower.show(); return; }   // a luta nem começou: sair não encerra a subida
  if (B.gym) Gym.showMap();
  else if (B.league) {
    const b = $('#bnew');
    if (B.phase !== 'over' && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Toque de novo para desistir'; setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'Desistir da Liga'; } }, 3500); return; }
    if (B.phase !== 'over') League.lost(); B.league = null; Gym.showMap();
  }
  else if (B.tower) {
    const b = $('#bnew');
    if (B.phase !== 'over' && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Toque de novo para desistir'; setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'Desistir da Torre'; } }, 3500); return; }
    if (B.phase !== 'over') Tower.lost(); B.tower = null; Tower.show();
  }
  else if (B.duel && B.duel.cup) {
    const b = $('#bnew');
    if (B.phase !== 'over' && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Toque de novo para sair'; say(`Toque em Sair de novo para interromper a luta da Copa. ${B.duel.id ? 'Você pode continuar depois, por até 3 horas.' : 'Só dá para recomeçar uma vez.'}`); setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = 'Sair da luta da Copa'; } }, 3500); return; }
    Cup.back();
  }
  else if (B.duel) Duel.show();
  else if (B.vil) { const st = B.vil.story; B.vil = null; leaveVil(st ? 'historia' : 'mapa'); }
  else newMatch();
});
addEventListener('resize', () => { if (B.started && !$('#battleview').hidden) drawHand(); });
$('#bhand').addEventListener('click', e => { const c = e.target.closest('[data-b]'); if (c && !c.disabled && !B.busy) { if (B.item) useItem(B.you[+c.dataset.b]); else chooseCard(B.you[+c.dataset.b]); } });
$('#bmoves').addEventListener('click', async e => {
  const g = e.target.closest('[data-g]');
  if (g && !g.disabled && !B.busy && !B.gmk.you && B.phase === 'move') {
    B.busy = true; drawAll();
    if (g.dataset.g === 'mega') { const r = S.byId.get(+g.dataset.f); if (r) await doMega('you', B.ay, r); }
    else await doDmax('you', B.ay);
    B.busy = false; B.ui = 'fight'; Keep.mark(); drawAll(); say(`O que ${B.ay.name} vai fazer?`); return;
  }
  const b = e.target.closest('[data-m]'); if (b && !b.disabled && !B.busy) { B.item = null; B.bagOpen = false; playTurn(B.ay.moves[+b.dataset.m]); }
});

async function chooseCard(f){
  B.bagOpen = false; Keep.mark({ k: 'c', i: B.you.indexOf(f) });
  if (B.phase === 'pick') {
    B.busy = true; B.ay = f; drawAll();
    say(`Vai, ${f.name}!`); log(`Você mandou ${esc(f.name)} para o campo.`); await sendOut('you', f);
    await sleep(300); await Hab.enter(); if (B.ay.hp <= 0 || B.ac.hp <= 0) return afterTurn(); B.busy = false; B.phase = 'move'; Keep.mark(); drawAll();
  } else if (B.phase === 'move') {
    B.busy = true; const old = B.ay; Replay.rec.turn();
    say(`Volte, ${old.name}! Vai, ${f.name}!`); log(`Você recolheu ${esc(old.name)} e mandou ${esc(f.name)}.`);
    await Hab.out(old);
    if (old.dmax) endDmax('you', old, true);
    Golpe.clearVolatile(old); Hab.leave(old);
    Replay.rec.add('r', 'you'); if (!reduced) await FX.recall($('#bmy'));
    B.ay = f; drawAll(); await sendOut('you', f); await sleep(300); await Hab.enter(); f.fresh = true;
    await attack(B.ac, B.ay, pickMove(B.ac, B.ay), 'cpu');
    await afterTurn();
  }
}
async function playTurn(myMove){
  B.busy = true; Keep.mark({ k: 'm', id: myMove.id }); Replay.rec.turn(); drawAll();
  await cpuGimmick();
  const Y = B.ay, C = B.ac, cm = pickMove(C, Y);
  if (Y.charging) myMove = Y.charging;
  if (Y.hp <= 0 || C.hp <= 0) return afterTurn();
  // v74: prioridade do golpe, depois Velocidade com estágios e paralisia
  // v81: Prankster, Gale Wings, Swift Swim, Quick Draw, Stall...
  const pri = (f, m) => f.recharge ? 0 : Hab.prio(f, f === Y ? C : Y, m);
  const bias = (f, m) => Hab.is(f, 'stall') || Hab.is(f, 'myceliummight') && m && m.c === 'status' ? -1 : Hab.is(f, 'quickdraw') && m && m.c !== 'status' && Math.random() < .3 || f.it === 'quick-claw' && Math.random() < .2 ? 1 : 0;
  const yp = pri(Y, myMove), cp = pri(C, cm), ys = Hab.speed(Y, C), cs = Hab.speed(C, Y), yb = bias(Y, myMove), cb = bias(C, cm);
  const yFirst = yp !== cp ? yp > cp : yb !== cb ? yb > cb : ys !== cs ? ys > cs : Math.random() < .5;
  const order = yFirst ? [[Y, C, myMove, 'you'], [C, Y, cm, 'cpu']] : [[C, Y, cm, 'cpu'], [Y, C, myMove, 'you']];
  if (yp === cp && yb !== cb) { const q = order[0][0]; if (q.it === 'quick-claw') await Held.tell(q, `${q.name} agiu primeiro!`, 'quick-claw', 600); }
  let k = 0;
  for (const [a, d, m, side] of order) { if (a.hp <= 0 || d.hp <= 0) break; await attack(a, d, m, side, k++ === 0); }
  await afterTurn();
}
async function tickDmax(){
  for (const [side, f] of [['you', B.ay], ['cpu', B.ac]]) {
    if (!f || !f.dmax) continue;
    if (f.hp <= 0) { endDmax(side, f, true); continue; }
    if (--f.dmax <= 0) { f.dmax = 1; endDmax(side, f); setHP(side, f); say(`${f.name} voltou ao tamanho normal.`); await sleep(700); }
  }
}
async function afterTurn(){
  await endOfTurn();
  await tickDmax();
  if (B.ac.hp <= 0) {
    const next = alive(B.cpu);
    if (!next.length) return endMatch(true);
    await sleep(400);
    B.ac = B.gym ? Gym.next(next) : next[Math.floor(Math.random() * next.length)];
    const main = B.gym && B.ac.base === GYMS[B.gym - 1].ace; if (main) { say(`${foe()}: “Agora é a vez do meu principal!”`); await sleep(1100); }
    say(`${foeSent()} ${B.ac.name}!`); log(`${foeSent()} ${esc(B.ac.name)} para o campo.`); await sendOut('cpu', B.ac); await sleep(300); await Hab.enter();
    if (B.ac.hp <= 0) return afterTurn();
  }
  if (B.ay.hp <= 0) {
    if (!alive(B.you).length) return endMatch(false);
    B.phase = 'pick'; B.busy = false; Keep.mark(); say(`${B.ay.name} desmaiou. Escolha o próximo no Disco de Duelo.`); drawAll(); keyBack(); return;
  }
  // v74: no 2º turno de Cavar/Voar, ou recarregando, o seu Pokémon age sozinho
  if (B.ay.charging || B.ay.recharge) {
    say(B.ay.charging ? `${B.ay.name} vai terminar ${B.ay.charging.n}!` : `${B.ay.name} precisa recarregar.`); drawAll(); await sleep(700);
    return playTurn(B.ay.charging || B.ay.moves[0]);
  }
  B.phase = 'move'; B.busy = false; Keep.mark(); say(`O que ${B.ay.name} vai fazer?`); drawAll(); keyBack();
}
// v106: quem joga pelo teclado volta para o menu no fim do turno (o golpe escolhido some e o foco se perdia)
let byKeys = false; document.addEventListener('click', e => { byKeys = e.isTrusted && e.detail === 0; }, true);
function keyBack(){
  if (!byKeys) return;
  for (const t of [60, 400]) setTimeout(() => {   // a 2ª vez pega o Disco, que se redesenha um pouco depois
    if (B.busy) return; const a = document.activeElement; if (a && a !== document.body && a.checkVisibility && a.checkVisibility()) return;
    const el = document.querySelector(B.phase === 'pick' ? '.dd-slot.pick' : '#battleview .bt-menu [data-act="fight"]'); if (el) el.focus({ preventScroll: true });
  }, t);
}
// ---------- v74: motor de golpes como nos jogos (estados, 2 turnos, recarga, atributos, vários golpes, dreno, recuo)
const sideOf = f => f === B.ay ? 'you' : 'cpu';
const elOf = f => f === B.ay ? $('#bmy') : $('#bmc');
const who = (f, side) => side === 'cpu' ? `${f.name} de ${foeShort()}` : f.name;
async function note(text, html, ms = 900){ say(text); if (html !== false) log(html || esc(text)); drawAll(); await sleep(ms); }
function bump(f, col){ if (reduced) return; const el = elOf(f); el.animate([{ filter: 'brightness(1)' }, { filter: `brightness(1.6) drop-shadow(0 0 10px ${col})` }, { filter: 'brightness(1)' }], { duration: 600 }); }
// some do campo (Cavar, Voar...) e volta
function hide(f, kind){
  Replay.rec.add('x', sideOf(f), kind);
  const el = elOf(f), flip = el.dataset.flip ? ' scaleX(-1)' : '';
  const to = kind === 'dig' || kind === 'dive' ? 'translateY(60%)' : kind === 'fly' ? 'translateY(-160%)' : 'scale(.2)';
  if (!reduced) el.animate([{ transform: flip.trim() || 'none', opacity: 1 }, { transform: to + flip, opacity: 0 }], { duration: 450, easing: 'ease-in' });
  setTimeout(() => { el.style.opacity = '0'; }, reduced ? 0 : 440);
}
function unhide(f){ Replay.rec.add('v', sideOf(f)); const el = elOf(f); el.style.opacity = ''; }
// estado principal (paralisia, sono...) no alvo; volta true se pegou
async function inflict(d, st, m, quiet, by){
  if (d.hp <= 0) return false;
  if (d.status) { if (!quiet) await note(`${d.name} já está ${Golpe.ST[d.status].n}.`); return false; }
  if (Hab.noStatus(d, st, by)) { if (!quiet) { const k = Hab.on(d); if (k) await Hab.tell(d, `Não afeta ${d.name}!`, k); else await note(`Não afeta ${d.name}...`); } return false; }
  if (Golpe.immune(st, d, m) && !((st === 'psn' || st === 'tox') && Hab.corrodes(by))) { if (!quiet) await note(`Não afeta ${d.name}...`); return false; }
  d.status = st; d.toxN = 0;
  if (st === 'slp') d.sleep = 1 + Math.floor(Math.random() * 3);
  if (st === 'frz' && d.charging) { d.charging = null; d.semi = null; unhide(d); }
  Music.fx('nope'); bump(d, Golpe.ST[st].c);
  await note(`${d.name} ${Golpe.ST[st].got}`, `<span class="gp-st" style="--c:${Golpe.ST[st].c}">${esc(d.name)} ${esc(Golpe.ST[st].got)}</span>`);
  if (await Held.cure(d)) return true;
  // v81: Synchronize devolve o estado; Poison Puppeteer também confunde
  if (by && by !== d && by.hp > 0) {
    if ((st === 'psn' || st === 'tox') && Hab.is(by, 'poisonpuppeteer')) { Hab.pop(by); await confuse(d, true, by); }
    if (Hab.is(d, 'synchronize') && !by.status && !['slp', 'frz'].includes(st)) { Hab.pop(d); await inflict(by, st, null, true); }
  }
  return true;
}
async function confuse(d, quiet, by){
  if (d.hp <= 0) return;
  if (Hab.noStatus(d, 'conf', by)) { if (!quiet) await note(`Não afeta ${d.name}...`); return; }
  if (d.conf) { if (!quiet) await note(`${d.name} já está confuso.`); return; }
  d.conf = 2 + Math.floor(Math.random() * 4); bump(d, '#ff8ad8');
  await note(`${d.name} ficou confuso!`); await Held.cure(d);
}
// by = quem causou, quando foi o adversário (Clear Body, Defiant, Contrary...)
async function stats(f, list, by){
  if (f.hp <= 0) return;
  list = await Hab.stages(f, list, by);
  for (const [id, n] of list) { const t = Golpe.change(f, id, n); if (t) { if (!/não pode/.test(t)) bump(f, n > 0 ? '#7dff7a' : '#6fa8ff'); await note(t, undefined, 700); } }
  await Hab.afterStages(f, list, by);
}
async function heal(f, amt, why){
  const before = f.hp; f.hp = Math.min(f.max, f.hp + Math.max(1, Math.floor(amt)));
  if (f.hp === before) return;
  setHP(sideOf(f), f); if (sideOf(f) === 'you') drawHand();
  await note(`${f.name} ${why || 'recuperou PS'}!`, `${esc(f.name)} ${why || 'recuperou'} ${f.hp - before} PS.`, 700);
}
async function hurt(f, amt, why){
  if (f.hp <= 0) return;
  const dmg = Math.max(1, Math.floor(amt)); f.hp = Math.max(0, f.hp - dmg);
  const el = elOf(f); if (!reduced) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
  setHP(sideOf(f), f); if (sideOf(f) === 'you') drawHand();
  await note(`${f.name} ${why}`, `${esc(f.name)} ${esc(why)} (-${dmg} PS)`, 800);
  await faintCheck(f);
}
async function faintCheck(f){
  if (f.hp > 0 || f.fainted) return;
  f.fainted = true; f.charging = null; f.semi = null; Replay.rec.add('f', sideOf(f));
  const el = elOf(f); el.style.opacity = ''; el.style.transform = ''; el.classList.add('faint');
  log(`<span class="ko">${esc(f.name)} desmaiou!</span>`); say(`${f.name} desmaiou!`); drawTeams(); await sleep(1100);
}
// antes do golpe: recarga, congelado, dormindo, paralisado, recuo, confusão. Volta false se não age.
async function canAct(a, side){
  if (a.recharge) { a.recharge = false; await note(`${who(a, side)} precisa recarregar!`); return false; }
  if (a.status === 'frz') {
    if (Math.random() < .2) { a.status = null; await note(`${a.name} descongelou!`); }
    else { bump(a, '#6fd3f0'); await note(`${who(a, side)} está congelado e não se mexe!`); return false; }
  }
  if (a.status === 'slp') {
    a.sleep -= Hab.is(a, 'earlybird') ? 2 : 1;
    if (a.sleep > 0) { bump(a, '#8e9bb0'); await note(`${who(a, side)} está dormindo.`); return false; }
    a.status = null; await note(`${a.name} acordou!`);
  }
  if (a.flinch) { a.flinch = false; await note(`${who(a, side)} recuou e não atacou!`); if (Hab.is(a, 'steadfast')) { Hab.pop(a); await stats(a, [[6, 1]]); } return false; }
  if (Hab.is(a, 'truant') && (a.loaf = !a.loaf) === false) { await Hab.tell(a, `${who(a, side)} está com preguiça!`); return false; }
  if (a.status === 'par' && Math.random() < .25) {
    if (a.charging) { a.charging = null; a.semi = null; unhide(a); }
    bump(a, '#e8c33a'); await note(`${who(a, side)} está paralisado! Não consegue se mover!`); return false;
  }
  if (a.conf) {
    a.conf--;
    if (!a.conf) await note(`${a.name} não está mais confuso!`);
    else {
      await note(`${who(a, side)} está confuso...`, false, 600);
      if (Math.random() < 1 / 3) {
        if (a.charging) { a.charging = null; a.semi = null; unhide(a); }
        const r = damage(a, a, { id: 0, n: 'Confusão', t: '???', c: 'physical', p: 40 }, true);
        await hurt(a, r.dmg, 'se machucou na confusão!'); return false;
      }
    }
  }
  return true;
}
async function attack(a, d, m, side, first = true){
  if (a.dmax && !m.max) m = maxMove(m);
  a.protect = false;
  if (!(await canAct(a, side))) { a.protChain = 0; return; }
  const me = elOf(a), them = elOf(d);
  const flip = me.dataset.flip ? ' scaleX(-1)' : '';
  const info = m.max ? null : Golpe.info(m), pr = Hab.prio(a, d, m);
  const second = !!a.charging;
  if (second) { a.charging = null; a.semi = null; unhide(a); }
  say(`${who(a, side)} usou ${m.n}!`);
  // 1º turno de um golpe de 2 turnos
  if (!m.max && !second && (Golpe.SEMI[m.id] || Golpe.CHARGE[m.id])) {
    a.charging = m; a.protChain = 0;
    if (Golpe.SEMI[m.id]) { a.semi = Golpe.SEMI[m.id]; hide(a, a.semi); await note(`${a.name} ${Golpe.SEMI_MSG[a.semi]}`, `${esc(a.name)} usou ${typeTag(m.t)} ${esc(m.n)} e ${esc(Golpe.SEMI_MSG[a.semi])}`); }
    else { bump(a, '#ffe680'); await note(`${a.name} ${Golpe.CHARGE[m.id]}`, `${esc(a.name)} usou ${typeTag(m.t)} ${esc(m.n)} e ${esc(Golpe.CHARGE[m.id])}`); if (Golpe.CHARGE_UP[m.id]) await stats(a, [Golpe.CHARGE_UP[m.id]]); }
    return;
  }
  // Proteger / Detectar
  if (!m.max && Golpe.PROTECT.has(m.id)) {
    await Hab.before(a, m);
    const ok = Math.random() < 1 / Math.pow(3, a.protChain || 0);
    a.protChain = ok ? (a.protChain || 0) + 1 : 0;
    if (ok && !first) { a.protChain = 0; await note(`${a.name} tentou se proteger, mas já tinha levado o golpe. Falhou!`); return; }
    if (ok) { a.protect = true; bump(a, '#9ff0ff'); await note(`${a.name} se protegeu!`); } else await note(`${a.name} tentou se proteger, mas falhou!`);
    return;
  }
  a.protChain = 0;
  await Hab.before(a, m);
  if (!reduced) { PokeAnim.act(me, 'prep'); await sleep(260); me.style.transform = (side === 'you' ? 'translate(14%,-10%)' : 'translate(-14%,10%)') + flip; await sleep(260); me.style.transform = flip.trim(); }
  const selfMove = m.c === 'status' && info && (info.target === 7 || info.target === 13 || info.target === 4 || info.cat === 3);
  // o alvo se protegeu ou sumiu do campo
  const pierce = d.protect && Hab.has('c', m) && (Hab.is(a, 'unseenfist') ? 1 : Hab.is(a, 'piercingdrill') ? .25 : 0);
  if (!selfMove && d.protect && !pierce) { await note(`${d.name} se protegeu!`, `${esc(a.name)} usou ${esc(m.n)}, mas ${esc(d.name)} se protegeu!`); return; }
  if (!selfMove && d.semi && !Hab.is(a, 'noguard') && !Hab.is(d, 'noguard') && !(Golpe.REACH[d.semi] || []).includes(m.id)) {
    Replay.rec.move(side, m); if (!reduced) await FX.move(m, me, them).catch(() => {});
    await note(`${a.name} errou! ${d.name} ${Golpe.SEMI_WHERE[d.semi]}.`, `${esc(a.name)} usou ${esc(m.n)}, mas errou: ${esc(d.name)} ${Golpe.SEMI_WHERE[d.semi]}.`); return;
  }
  // precisão com Precisão e Evasão
  const sa = a.stg || Golpe.stages(), sd = d.stg || Golpe.stages();
  const ohko = info && info.cat === 9;
  const accN = selfMove || m.a == null ? 101 : ohko ? (a.lv >= d.lv ? 30 + (a.lv - d.lv) : 0) : m.a * Hab.acc(a, d, m) * Golpe.multAcc(Math.max(-6, Math.min(6, (Hab.is(d, 'unaware') ? 0 : sa.acc) - (Hab.seesAll(Hab.on(a)) ? 0 : sd.eva))));
  const missed = Math.random() * 100 >= accN;
  Replay.rec.move(side, m); if (!reduced) await FX.move(m, me, them).catch(() => {}); else await sleep(250);
  if (missed) {
    log(`${esc(a.name)} usou ${esc(m.n)}, mas errou!`); say(`${a.name} errou o ataque!`); await sleep(900);
    return;
  }
  // ----- golpes de estado
  if (m.c === 'status' && !m.max) {
    log(`${side === 'cpu' ? 'CPU: ' : ''}${esc(a.name)} usou ${typeTag(m.t)} ${esc(m.n)}.`);
    if (m.id === Golpe.REST) {
      if (Hab.noStatus(a, 'slp')) return note('Mas não aconteceu nada: ele não consegue dormir.');
      if (a.hp >= a.max) return note('Mas não aconteceu nada: os PS já estão cheios.');
      a.status = 'slp'; a.sleep = 3; a.toxN = 0; await heal(a, a.max, 'dormiu e recuperou todos os PS'); return;
    }
    if (!selfMove) {
      const xb = Hab.calc(a, d, m, { pr });
      if (xb.block) return Hab.blocked(d, xb.block);
      if (Hab.prankBlock(a, d, m)) return note(`Não afeta ${d.name}: tipos Sombrios ignoram o Prankster.`);
      // Magic Bounce: o golpe volta para quem usou
      if (Hab.is(d, 'magicbounce') && !Hab.is(a, 'moldbreaker', 'teravolt', 'turboblaze') && [1, 2, 5].includes(info.cat)) { await Hab.tell(d, `${d.name} devolveu ${m.n}!`); [a, d] = [d, a]; if (Hab.is(d, 'goodasgold')) return note(`Não afeta ${d.name}...`); }
      if (Golpe.POWDER.has(m.id) && Hab.is(d, 'overcoat')) return Hab.tell(d, `Não afeta ${d.name}!`);
    }
    if (Golpe.powderBlocked(m, d)) return note(`Não afeta ${d.name}...`);
    if (m.t === 'electric' && info.cat === 1 && eff(m.t, d.types) === 0) return note(`Não afeta ${d.name}...`);
    if (info.cat === 1) {
      if (m.id === Golpe.TOXIC) return void (await inflict(d, 'tox', m, false, a));
      const st = Golpe.AIL[info.ail];
      if (st) return void (await inflict(d, st, m, false, a));
      if (info.ail === 6) return confuse(d, false, a);
      if (info.ail === 8) { if (d.trap) return note(`${d.name} já está preso.`); d.trap = 4 + Math.floor(Math.random() * 2); return note(`${d.name} ficou preso!`); }
      if (info.ail === 18) { if (d.seed) return note(`${d.name} já tem uma semente.`); if (d.types.includes('grass')) return note(`Não afeta ${d.name}...`); d.seed = true; bump(d, '#7dff7a'); return note(`Uma semente foi plantada em ${d.name}!`); }
      return note('Mas não aconteceu nada.');
    }
    if (info.cat === 2) { const self = info.target === 7 || info.target === 13; return stats(self ? a : d, info.stats, self ? null : a); }
    if (info.cat === 3) { if (a.hp >= a.max) return note(`Os PS de ${a.name} já estão cheios!`); return heal(a, a.max * info.heal / 100); }
    if (info.cat === 5) { await stats(d, info.stats, a); return confuse(d, false, a); }
    return note('Mas não aconteceu nada.');
  }
  // ----- golpes de dano
  const hits = info && info.minH ? (Hab.is(a, 'skilllink') ? info.maxH : info.minH === info.maxH ? info.minH : [2, 2, 2, 3, 3, 3, 4, 5][Math.floor(Math.random() * 8)] + (info.minH > 2 ? info.minH - 2 : 0)) : 1;
  let total = 0, r = null, n = 0, anyCrit = false, saved = ''; const was = d.hp;
  for (; n < hits && d.hp > 0; n++) {
    r = damage(a, d, m, true, { pr, last: !first });
    if (r.x.block) break;
    if (ohko && r.e > 0) r = { dmg: Hab.is(d, 'sturdy') ? 0 : d.hp, e: 1, crit: false, x: r.x };
    if (pierce) r.dmg = Math.max(1, Math.floor(r.dmg * pierce));
    // quem está debaixo da terra leva o dobro de Terremoto (e quem está no céu, de Furacão...)
    if (d.semi && (Golpe.REACH[d.semi] || []).includes(m.id)) r.dmg *= 2;
    saved = Hab.guard(a, d, m, r) || saved;
    d.hp = Math.max(0, d.hp - r.dmg); total += r.dmg; anyCrit = anyCrit || r.crit;
    if (r.e > 0 && !reduced) { them.classList.remove('hit'); void them.offsetWidth; them.classList.add('hit'); PokeAnim.act(them, 'hit'); if (r.e > 1) FX.shake(r.e >= 4 ? 14 : 9); if (r.crit) FX.flash('#fff', .85); }
    setHP(side === 'you' ? 'cpu' : 'you', d); if (side === 'cpu') drawHand();
    if (r.e === 0) break;
    if (hits > 1) await sleep(260);
  }
  if (r.x.block) {
    log(`${side === 'cpu' ? 'CPU: ' : ''}${esc(a.name)} usou ${typeTag(r.x.t)} ${esc(m.n)}.`);
    if (Held.choice(a)) a.lock = null;
    return Hab.blocked(d, r.x.block);
  }
  let tag = '';
  if (r.e === 0) tag = ' <span class="nve">Não teve efeito…</span>';
  else if (r.e > 1) tag = ` <span class="se">É super efetivo${r.e >= 4 ? ' (4×)' : ''}!</span>`;
  else if (r.e < 1) tag = ' <span class="nve">Não é muito efetivo…</span>';
  log(`${side === 'cpu' ? 'CPU: ' : ''}${esc(a.name)} usou ${typeTag(r.x.t)} ${esc(m.n)} e causou ${total} de dano${hits > 1 && r.e > 0 ? ` (${n} golpes)` : ''}.${anyCrit ? ' <strong>Golpe crítico!</strong>' : ''}${ohko && r.e > 0 ? ' <strong>Nocaute de um golpe!</strong>' : ''}${tag}`);
  if (r.e === 0) say('Não teve efeito…'); else if (hits > 1) say(`Acertou ${n} vez${n > 1 ? 'es' : ''}!`); else if (r.e > 1) say('É super efetivo!'); else if (r.e < 1) say('Não é muito efetivo…'); else if (anyCrit) say('Golpe crítico!');
  await sleep(1000);
  if (r.e === 0) { if (Held.choice(a)) a.lock = null; return; }
  if (saved) await Hab.guarded(d, saved);
  // fogo descongela
  if (r.x.t === 'fire' && d.status === 'frz' && d.hp > 0) { d.status = null; await note(`${d.name} descongelou com o calor!`); }
  if (info && !m.max) {
    // dreno e recuo
    if (info.drain > 0 && total > 0 && Hab.is(d, 'liquidooze')) { Hab.pop(d); if (!Hab.safe(a)) await hurt(a, total * info.drain / 100, 'sugou um líquido ruim!'); }
    else if (info.drain > 0 && total > 0) await heal(a, total * info.drain / 100, 'sugou energia');
    if (info.drain < 0 && total > 0 && a.hp > 0 && !Hab.is(a, 'rockhead', 'magicguard')) await hurt(a, total * -info.drain / 100, 'levou dano de recuo!');
    if (info.cat === 8 && info.heal > 0) await heal(a, a.max * info.heal / 100);
    // efeitos extras (com chance)
    // v81: Sheer Force troca o efeito extra por força; Shield Dust barra; Serene Grace dobra a chance
    const luck = Hab.is(a, 'serenegrace') ? 2 : 1;
    if (d.hp > 0 && r.x.sec && !(r.x.D === 'shielddust' && Hab.second(info, m))) {
      const roll = c => !c || Math.random() * 100 < c * luck;
      if (info.cat === 4 && info.ail && roll(info.ailC)) {
        const st = Golpe.AIL[info.ail];
        if (st) await inflict(d, st, m, true, a);
        else if (info.ail === 6) await confuse(d, true, a);
        else if (info.ail === 8 && !d.trap) { d.trap = 4 + Math.floor(Math.random() * 2); await note(`${d.name} ficou preso!`); }
      }
      if (info.cat === 6 && info.stats.length && roll(info.statC)) await stats(d, info.stats, a);
      const fl = info.flinch || (Hab.is(a, 'stench') ? 10 : 0);
      if (fl && first && Math.random() * 100 < fl * luck && r.x.D !== 'innerfocus') d.flinch = true;
    }
    if (info.cat === 7 && info.stats.length && r.x.sec && roll2(info.statC && info.statC * luck)) await stats(a, info.stats);
    if (Golpe.RECHARGE.has(m.id) && a.hp > 0) a.recharge = true;
  }
  await Hab.after(a, d, m, r, r.x, total, was);
  await Held.after(a, d, m, r, r.x, total, first);
  await faintCheck(d);
  await Hab.ko(a, d);
  if (!m.max && Golpe.SELFKO.has(m.id) && a.hp > 0) { a.hp = 0; setHP(side, a); await faintCheck(a); }
  await faintCheck(a);
}
const roll2 = c => !c || Math.random() * 100 < c;
// fim do turno: queimadura, veneno, semente, preso
async function endOfTurn(){
  await Hab.turnEnd();
  for (const [f, foeF] of [[B.ay, B.ac], [B.ac, B.ay]]) {
    if (!f || f.hp <= 0) continue;
    f.flinch = false; await Held.turn(f);
    const free = Hab.safe(f), ven = f.status === 'psn' || f.status === 'tox';
    if (ven && Hab.is(f, 'poisonheal')) { if (f.hp < f.max) { Hab.pop(f); await heal(f, f.max / 8, 'recuperou PS com o veneno'); } }
    else if (free) { /* Magic Guard: só leva dano de golpes */ }
    else if (f.status === 'brn') await hurt(f, f.max / (Hab.is(f, 'heatproof') ? 32 : 16), 'sofreu com a queimadura!');
    else if (f.status === 'psn') await hurt(f, f.max / 8, 'sofreu com o veneno!');
    else if (f.status === 'tox') { f.toxN = Math.min(15, (f.toxN || 0) + 1); await hurt(f, f.max * f.toxN / 16, 'sofreu com o veneno forte!'); }
    if (f.hp > 0 && f.seed && !free && foeF && foeF.hp > 0) { const amt = Math.max(1, Math.floor(f.max / 8)); await hurt(f, amt, 'teve os PS sugados pela semente!'); if (foeF.hp > 0 && Hab.is(f, 'liquidooze')) { if (!Hab.safe(foeF)) await hurt(foeF, amt, 'sugou um líquido ruim!'); } else if (foeF.hp > 0) await heal(foeF, amt, 'recuperou PS com a semente'); }
    if (f.hp > 0 && f.trap && free) f.trap--;
    else if (f.hp > 0 && f.trap) { f.trap--; await hurt(f, f.max / 8, f.trap ? 'está preso e se machucou!' : 'se soltou, mas se machucou!'); }
  }
}
function endMatch(won){
  Replay.rec.stop(won);
  resetGimmicks(); Keep.over(won);
  if (won && !reduced) PokeAnim.act($('#bmy'), 'win');
  B.phase = 'over'; B.busy = false; drawAll();
  const f = $('#bfinal'); f.hidden = false;
  if (B.league) return League.end(won, f);
  if (B.duel) return Duel.end(won, f);
  if (B.tower) return Tower.end(won, f);
  if (B.vil) return Vil.end(won, f);
  const g = B.gym ? GYMS[B.gym - 1] : null, gi = B.gym;
  const msg = won ? [g ? `Você venceu ${g.f ? 'a' : 'o'} Líder ${g.leader}!` : 'Você venceu a partida!', 'var(--good)', `Você nocauteou os 5 Pokémon ${g ? g.f ? 'da líder' : 'do líder' : 'da CPU'} com ${alive(B.you).length} dos seus ainda de pé.`]
                  : [g ? `${g.f ? 'A' : 'O'} Líder ${g.leader} venceu` : `${foe()} venceu a partida`, 'var(--bad)', `Todos os seus Pokémon desmaiaram. ${g ? g.f ? 'A líder' : 'O líder' : foe()} ainda tinha ${alive(B.cpu).length} de pé.`];
  const kos = B.cpu.filter(x => x.hp <= 0).length, hpLeft = B.you.reduce((a, x) => a + Math.max(0, x.hp), 0) / B.you.reduce((a, x) => a + x.max, 0);
  const pts = kos * 100 + (won ? 500 + alive(B.you).length * 150 + Math.round(hpLeft * 200) : 0);
  Rank.submit('battle', pts, true);
  const reward = !won ? '' : g ? '<div id="bgym" class="gymrew">Conferindo a insígnia...</div>' : '<span id="bcoins" class="mk-price" style="justify-content:center"><i class="coin"></i>Contando PokéMoedas...</span>';
  const btns = g ? `<div class="fbtns"><button class="btn${won ? '' : ' primary'}" id="bagain">${won ? 'Revanche' : 'Tentar de novo'}</button><button class="btn${won ? ' primary' : ''}" id="bmap">Voltar ao mapa</button></div>`
                 : '<button class="btn primary" id="bagain">Jogar de novo com 5 cartas novas</button>';
  f.innerHTML = `<div class="final"><h2 style="color:${msg[1]}">${msg[0]}</h2><span>${msg[2]}</span><span class="num" style="font-size:28px;color:var(--accent)">${pts} pontos</span>${reward}<span class="eggline" id="begg"></span>${btns}</div>`;
  $('#bagain').addEventListener('click', () => { if (!B.busy) newMatch(); });
  const bm = $('#bmap'); if (bm) bm.addEventListener('click', () => Gym.showMap());
  if (won && !g) Market.win('battle').then(r => { const el = $('#bcoins'); if (!el) return;
    el.innerHTML = '<i class="coin"></i>' + (!r ? 'Não foi possível pagar as PokéMoedas agora.' : r.gained ? `+${r.gained} PokéMoedas!` : Market.why(r.reason)); });
  // v107: sem resposta do servidor a luta continua aberta lá. "Revanche" abriria outra por cima, então só aparece depois do registro
  if (won && g) {
    const el = $('#bgym'), more = $('#bagain'), left = alive(B.you).length, run = {};
    const register = () => { more.hidden = true; el.textContent = 'Conferindo a insígnia...'; Gym.won(gi, left, run).then(r => {
      if ($('#bgym') !== el) return;
      el.innerHTML = r.retry ? r.html + '<button class="btn primary" id="bgretry">Tentar registrar de novo</button>' : r;
      if (r.retry) $('#bgretry').addEventListener('click', register); else more.hidden = false;
      bm.classList.toggle('primary', !r.retry);
    }); };
    register();
  }
  Egg.step('battle').then(r => { const el = $('#begg'); if (el && r) el.innerHTML = Egg.line(r, 'Partida terminada'); });
  say(msg[0]);
}


// v73: tocar no IV do seu Pokémon abre os IVs da mão inteira
// v81: tocar na habilidade (sua ou do rival) mostra o que ela faz
function showAbs(side){
  const row = f => `<div class="iv-card ha-card${f === B.ay || f === B.ac ? ' on' : ''}"><div class="iv-who"><img src="${S.front[f.id]}" alt=""><b>${esc(f.name)}</b></div><p><b>${esc(f.ab ? Hab.name(f.ab) : (Hab.info(f.id) || { n: 'Sem habilidade' }).n)}</b>${esc(f.ab ? Hab.text(f.ab) : 'Sem efeito nas batalhas do POKE HUB.')}</p>${f.it0 ? `<p class="sg-inf"><b>${esc(Held.name(f.it0))}${f.it ? '' : ' (já usado nesta luta)'}</b>${esc(Held.text(f.it0))}</p>` : ''}</div>`;
  if (!B.ay || !B.ac) return; Music.blip(880, .04);
  Pop.open('habs', `<h2 class="rw-h">HABILIDADES E ITENS</h2><p class="rw-sub">Cada Pokémon luta com a melhor habilidade da espécie dele. Ela funciona sozinha, dos dois lados.</p>
    <h3 class="ha-h">EM CAMPO</h3><div class="iv-list">${(side === 'cpu' ? [B.ac, B.ay] : [B.ay, B.ac]).map(row).join('')}</div><h3 class="ha-h">O RESTO DO SEU TIME</h3><div class="iv-list">${B.you.filter(f => f !== B.ay).map(row).join('')}</div>`, 'Habilidades na batalha');
}
document.addEventListener('click', e => { const b = e.target.closest('#bfield [data-ha]'); if (b) showAbs(b.dataset.ha); });
function showIvs(){
  if (!B.you || !B.you.length) return;
  Music.blip(880, .04);
  Pop.open('ivs', `<h2 class="rw-h">IVs DA SUA MÃO</h2><p class="rw-sub">Cada atributo tem um IV de 0 a 31. Quanto maior, mais forte: um 31 vale até +15 no atributo no nível 50. As cartas sorteadas ganham IVs novos a cada partida.</p>${B.gym ? `<p class="rw-sub gn-ivs">${Gym.advLine()} O maior total do outro lado é <b>${Gym.bestIv(B.cpu)} de 186</b>.</p>` : ''}
    <div class="iv-list">${B.you.map(f => `<div class="iv-card${f === B.ay ? ' on' : ''}"><div class="iv-who"><img src="${S.front[f.id]}" alt=""><b>${esc(f.name)}</b>${f.adv ? '<span class="gn-adv in">VANTAGEM</span>' : ''}</div>${IV.bars(f.iv || [31, 31, 31, 31, 31, 31])}</div>`).join('')}</div>`, 'IVs da sua mão');
}
$('#bhy').addEventListener('click', e => { if (e.target.closest('[data-ivs]')) showIvs(); });
$('#bhy').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-ivs]')) { e.preventDefault(); showIvs(); } });
