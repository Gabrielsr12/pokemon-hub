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
const foeShort = () => B.gym ? GYMS[B.gym - 1].leader : B.league ? LEAGUE[B.league.stage - 1].name : B.duel ? B.duel.nickname : B.tower ? Tower.foeName().split(' ').pop() : B.vil ? Vil.foeShort() : B.foeT ? B.foeT.name.split(' ').pop() : 'CPU';
const foeSpr = () => B.gym ? GYMS[B.gym - 1].spr : B.league ? LEAGUE[B.league.stage - 1].spr : B.tower ? Tower.foeSprite() : B.vil ? Vil.foeSprite() : B.foeT ? B.foeT.spr : 'unknown';
// imagem do oponente: sprite de treinador, ou o avatar do amigo no duelo
const foeImg = cls => B.duel ? ((cls === 'itr' ? avatarBody(B.duel.avatar, cls) : avatarImg(B.duel.avatar, cls)) || SPR.trainerImg('unknown', { cls })) : SPR.trainerImg(foeSpr(), { cls });
const whenIdle = async () => { while (B.busy) await new Promise(r => setTimeout(r, 120)); };
let backP = null;
const getBack = () => backP || (backP = lazy('data/back.json').catch(() => ({})));
const sleep = ms => new Promise(r => setTimeout(r, ms / (+$('#bspeed').value || 1)));
// v49: segue o aparelho OU a opção Reduzir animações / Modo economia das Configurações (config.js)
let reduced = Cfg.calm();
Cfg.on(() => { reduced = Cfg.calm(); });
function randomHand(n, exclude){
  const pool = S.index.filter(r => !r[6].includes('F') && S.front[r[0]] && !exclude.has(r[0]));
  const out = new Set(); while (out.size < n) out.add(pool[Math.floor(Math.random()*pool.length)][0]); return [...out];
}
// v73: IVs (0 a 31 por atributo) no lugar do 31 fixo; iv = os 6 IVs do Pokémon (ver js/ivs.js)
const lvStat = (b, i, L = 50, iv = 31) => i === 0 ? Math.floor((2*b+iv)*L/100) + L + 10 : Math.floor((2*b+iv)*L/100) + 5;
// IV mínimo dos oponentes: líderes, Liga e andares altos da Torre vêm mais fortes
const cpuIv = () => IV.roll(B.gym ? Math.min(20, 4 + B.gym * 2) : B.league ? 20 : B.tower ? Math.min(24, B.tower.floor) : B.vil ? 6 : 0);
// golpes padrão: os 4 golpes de ataque mais recentes aprendidos por nível até o 50
async function baseMoves(id){
  const d = await getDetail(id);
  const set = (d.mvs.find(([, l]) => l.some(x => x[1] === 1)) || d.mvs[0] || ['', []])[1];
  const learned = set.filter(x => x[1] === 1 && x[2] <= 50).sort((a, b) => b[2] - a[2]).map(x => x[0]);
  const ids = []; for (const m of learned) { const mv = S.dict.moves[m]; if (mv && mv.p && mv.c !== 'status' && !ids.includes(m)) ids.push(m); if (ids.length >= 4) break; }
  if (!ids.length) ids.push(33);
  return ids;
}
// v31: "over" são os golpes ensinados por MT/MO (4 posições, null = golpe padrão)
function applyMoves(ids, over){
  const out = ids.slice();
  if (Array.isArray(over)) over.forEach((m, i) => { if (m && S.dict.moves[m] && !out.includes(m)) { if (i < out.length) out[i] = m; else out.push(m); } });
  return out.slice(0, 4);
}
async function fighter(id, lv = 50, over = null, iv = null){
  const r = S.byId.get(id); const ids = applyMoves(await baseMoves(id), over);
  iv = iv || IV.roll();
  const st = r[4].map((b, i) => lvStat(b, i, lv, iv[i]));
  return { id, base: id, lv, iv, name: r[1], types: r[3], st, raw: r[4], hp: st[0], max: st[0], moves: ids.map(m => ({ id: m, ...S.dict.moves[m] })) };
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
  const img = sideEl(side);
  Music.fx('shiny'); FX.flash(col, .7);
  if (!reduced) await img.animate([{ filter: 'brightness(1)' }, { filter: `brightness(0) invert(1) drop-shadow(0 0 18px ${col})`, offset: .4 }, { filter: `brightness(0) invert(1) drop-shadow(0 0 26px ${col})`, offset: .7 }, { filter: 'brightness(1)' }], { duration: 1100 }).finished.catch(() => {});
}
async function doMega(side, f, r){
  B.gmk[side] = 'mega';
  const old = f.name; if (!f.orig) f.orig = { name: f.name, types: f.types, st: f.st, raw: f.raw }; f.mega = r[0]; f.id = r[0]; f.name = megaName(f, r); f.types = r[3]; f.raw = r[4];
  const st = r[4].map((b, i) => lvStat(b, i, f.lv, f.iv ? f.iv[i] : 31)); st[0] = f.max; f.st = st;
  say(`${side === 'cpu' ? `${foe()}: ` : ''}${old} está reagindo à Pedra-chave!`); log(`<strong>${esc(old)} Mega Evoluiu em ${esc(f.name)}!</strong>`);
  await gimmickFx(side, '#ffd34d');
  showMon(side, f); if (!reduced) PokeAnim.act(sideEl(side), 'win');
  say(`${old} Mega Evoluiu em ${f.name}!`); drawAll(); await sleep(900);
}
async function doDmax(side, f){
  B.gmk[side] = 'dmax';
  const g = gmaxOf(f.base);
  f.dmax = 3; f.gmax = g ? g[0] : 0; f.hp = f.hp * 2; f.max = f.max * 2;
  say(`${side === 'cpu' ? `${foe()}: ` : ''}${f.name} vai ${g ? 'Gigantamax' : 'Dynamax'}izar!`); log(`<strong>${esc(f.name)} ${g ? 'Gigantamaxizou' : 'Dynamaxizou'}!</strong> PS em dobro e Golpes Max por 3 turnos.`);
  await gimmickFx(side, '#ff3d6a');
  if (g) { f.id = g[0]; showMon(side, f); }
  sideEl(side).classList.add('dmax'); setHP(side, f); if (side === 'you') drawHand();
  drawAll(); await sleep(700);
}
function endDmax(side, f, quiet){
  if (!f || !f.dmax) return;
  f.dmax = 0; f.max = Math.round(f.max / 2); f.hp = Math.min(f.max, Math.ceil(f.hp / 2));
  if (f.gmax) { f.id = f.mega || f.base; f.gmax = 0; }
  const img = sideEl(side); img.classList.remove('dmax');
  if (!quiet) { if ((side === 'you' ? B.ay : B.ac) === f) { showMon(side, f); } log(`${esc(f.name)} voltou ao tamanho normal.`); }
}
// fim da partida: tudo volta ao normal (a Liga usa as mesmas cartas na luta seguinte)
function resetGimmicks(){
  for (const [side, team] of [['you', B.you], ['cpu', B.cpu]]) for (const f of team || []) {
    if (f.dmax) endDmax(side, f, true);
    if (f.orig) { Object.assign(f, f.orig); f.id = f.base; f.mega = 0; delete f.orig; }
  }
  ['#bmy', '#bmc'].forEach(s => $(s).classList.remove('dmax'));
}
// golpes ensinados com MT/MO no time de um treinador (duelo e Torre). Sem a migração 0028, vem vazio.
const TMV = new Map();
async function teamMoves(pid){
  if (!pid || !Rank.online) return [];
  if (TMV.has(pid) && Date.now() - TMV.get(pid).t < 30000) return TMV.get(pid).v;
  let v = [];
  try { const r = await Rank.rpc('pokehub_team_moves', { p_profile: pid }); v = Array.isArray(r) ? r : []; } catch (e) { v = []; }
  TMV.set(pid, { t: Date.now(), v }); return v;
}
// a CPU usa o seu truque uma vez: Mega se o Pokémon tiver, senão Dynamax no último Pokémon
async function cpuGimmick(){
  if (B.gmk.cpu || !B.ac || B.ac.hp <= 0) return;
  const m = megasOf(B.ac.base);
  if (m.length) return doMega('cpu', B.ac, m[Math.floor(Math.random() * m.length)]);
  if (alive(B.cpu).length === 1 && (B.gym || B.league || B.tower || B.duel || B.vil || Math.random() < .6)) return doDmax('cpu', B.ac);
}
const eff = (mt, types) => types.reduce((m, t) => m * (S.dict.chart[mt]?.[t] ?? 1), 1);
function damage(a, d, mv, roll = true){
  const phys = mv.c === 'physical';
  const A = phys ? a.st[1] : a.st[3], D = phys ? d.st[2] : d.st[4];
  const base = Math.floor(Math.floor(Math.floor(2*(a.lv || 50)/5 + 2) * mv.p * A / D) / 50) + 2;
  const stab = a.types.includes(mv.t) ? 1.5 : 1, e = eff(mv.t, d.types);
  const crit = roll && Math.random() < 1/16 ? 1.5 : 1;
  const rnd = roll ? 0.85 + Math.random() * 0.15 : 0.925;
  return { dmg: e === 0 ? 0 : Math.max(1, Math.floor(base * stab * e * crit * rnd)), e, crit: crit > 1 };
}
function pickMove(a, d){
  const scored = a.moves.map(m => ({ m, v: damage(a, d, m, false).dmg * ((m.a ?? 100) / 100) })).sort((x, y) => y.v - x.v);
  return Math.random() < 0.75 ? scored[0].m : scored[Math.floor(Math.random() * scored.length)].m;
}
function log(html){ const l = $('#blog'); l.insertAdjacentHTML('beforeend', `<div>${html}</div>`); l.scrollTop = l.scrollHeight; }
function say(t){ $('#bmsg').textContent = t; }
const hpCol = p => p > 50 ? 'var(--good)' : p > 20 ? 'var(--warn)' : 'var(--bad)';
function setHP(side, f){
  const pct = Math.max(0, f.hp / f.max * 100); const bar = $(side === 'you' ? '#bhpy' : '#bhpc');
  bar.style.width = pct + '%'; bar.style.background = hpCol(pct);
  if (side === 'you') $('#bhpny').textContent = `${Math.max(0, f.hp)} / ${f.max}`;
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
    const label = f.hp <= 0 ? '<span class="res" style="background:var(--bad)">FORA</span>' : f === B.ay ? '<span class="res" style="background:var(--good)">EM CAMPO</span>' : '';
    return `<button class="pcard${f.hp <= 0 ? ' ko' : ''}${f === B.ay ? ' onfield' : ''}${B.item && pickable(f) ? ' target' : ''}" data-b="${i}" ${pickable(f) ? '' : 'disabled'}
      style="--x:${o * spread}px;--y:${Math.abs(o) ** 1.6 * 9}px;--r:${o * rot}deg;--z:${i + 1}" aria-label="${esc(f.name)}, ${f.hp} de ${f.max} PS">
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
    const e = eff(m.t, B.ac.types); const stab = B.ay.types.includes(m.t);
    const hint = e === 0 ? ['Sem efeito', 'var(--muted)'] : e > 1 ? ['Super efetivo', 'var(--good)'] : e < 1 ? ['Pouco efetivo', 'var(--warn)'] : ['Normal', 'var(--muted)'];
    return `<button class="mbtn" data-m="${i}" style="--mt:${tcol(m.t)}" ${B.busy ? 'disabled' : ''}><strong>${esc(m.n)}</strong>
      <span class="mi">${typeTag(m.t)}<span class="num">Poder ${m.p}${stab ? ' ×1,5' : ''}</span><span class="num">Prec. ${m.a != null ? m.a + '%' : '—'}</span><span class="hint${e === 1 ? ' n' : ''}" style="color:${hint[1]}">${hint[0]}</span></span></button>`;
  }).join('');
}
// itens da Bag na batalha: escolher o item, depois a carta; gasta o turno
const canUse = (k, f) => { const it = ITEMS[k]; return !!it && (it.revive ? f.hp <= 0 : f.hp > 0 && f.hp < f.max); };
function drawItems(){
  const box = $('#bitems');
  if (B.phase !== 'move' || !B.ay || !B.ac || (B.busy && !B.item)) { box.innerHTML = ''; return; }
  if (B.item) {
    const it = ITEMS[B.item];
    box.innerHTML = `<div class="ipick"><span class="iico" aria-hidden="true">${it.icon}</span><span>${esc(it.pix)}: ESCOLHA O POKEMON NO DISCO</span><button class="btn" data-icancel>Cancelar</button></div>`;
    return;
  }
  if (!B.bagOpen) {
    box.innerHTML = `<button class="ibtn bagbtn" data-bag ${B.busy ? 'disabled' : ''}><span class="iico" aria-hidden="true">${BAG_ICON}</span>BOLSA <b>${Bag.total()}</b></button>`;
    return;
  }
  box.innerHTML = `<div class="ilist">${ITEM_KEYS.map(k => { const it = ITEMS[k], n = Bag.count(k);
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
  const k = B.item, it = ITEMS[k]; if (!it || !canUse(k, f)) return;
  B.busy = true; B.item = null; B.bagOpen = false; drawAll();
  try { await Bag.use(k); }
  catch (e) { Music.fx('nope'); say(/sem item/.test(e.message || '') ? `Você não tem mais ${it.name}.` : 'Sem conexão com o servidor. O item não foi gasto.'); B.busy = false; drawAll(); return; }
  const before = Math.max(0, f.hp);
  f.hp = it.revive ? Math.max(1, Math.floor(f.max * it.revive)) : Math.min(f.max, f.hp + (it.heal || Math.max(1, Math.floor(f.max * it.pct))));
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
  img.classList.remove('faint', 'hit');
  if (side === 'you') { const bk = B.back[f.id]; img.src = bk || S.front[f.id]; img.dataset.flip = bk ? '' : '1'; img.style.transform = bk ? '' : 'scaleX(-1)'; $('#bny').textContent = f.name; $('#blvy').innerHTML = `${f.iv ? IV.badge(f.iv, 'role="button" tabindex="0" data-ivs') : ''}Nv. ${f.lv || 50}`; }
  else { img.src = S.front[f.id]; img.dataset.flip = ''; img.style.transform = ''; $('#bnc').textContent = f.name; $('#blvc').innerHTML = `${f.iv ? IV.badge(f.iv) : ''}Nv. ${f.lv || 50}`; }
  img.hidden = false; $(side === 'you' ? '#bhy' : '#bhc').hidden = false; setHP(side, f);
  PokeAnim.attach(img, f.id, { back: side === 'you' && !!B.back[f.id], dir: side === 'you' ? -1 : 1 });
}
async function sendOut(side, f){ showMon(side, f); if (!reduced) await FX.throwBall(side, side === 'you' ? $('#bmy') : $('#bmc')); }
async function newMatch(){
  if (!S.dict) return;
  // v12: cada partida tem um número; se outra começar no meio (duas entradas seguidas), esta para e não entra duas vezes
  const run = B.run = (B.run || 0) + 1, stale = () => run !== B.run;
  B.started = true; B.busy = true; B.phase = 'idle'; B.ay = B.ac = null; B.item = null; B.bagOpen = false; B.gmk = { you: null, cpu: null };
  ['#bmy', '#bmc'].forEach(s => $(s).classList.remove('dmax'));
  ['#bmc', '#bmy', '#bhc', '#bhy'].forEach(s => $(s).hidden = true);
  $('#bfinal').hidden = true; $('#blog').innerHTML = ''; $('#bmoves').innerHTML = ''; say('Embaralhando as cartas…');
  const g = B.gym ? GYMS[B.gym - 1] : null, L = B.league ? LEAGUE[B.league.stage - 1] : null, D = B.duel, TW = B.tower, VL = B.vil;
  B.foeT = g || L || D || TW || VL ? null : FOES[Math.floor(Math.random() * FOES.length)];
  $('#bfoe').innerHTML = foeImg('foespr') + `<span>${esc(pixTxt(foeShort()))}</span>`;
  SPR.setBg($('#bfield'), g ? 'assets/pixellab/fundo-ginasio.png' : L || (TW && Tower.boss(TW.floor)) ? 'assets/pixellab/fundo-liga.png' : D || VL ? 'assets/pixellab/fundo-captura.png' : TW ? 'assets/pixellab/fundo-ginasio.png' : 'assets/pixellab/fundo-batalha.png');
  $('#bnew').textContent = g ? 'Mapa dos ginásios' : L ? 'Desistir da Liga' : D ? 'Voltar aos amigos' : TW ? 'Desistir da Torre' : VL ? (VL.story ? 'Voltar à história' : 'Voltar ao mapa') : 'Nova partida'; delete $('#bnew').dataset.armed;
  let you, cpu, back;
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
    const vt = Vil.team(), yi = randomHand(5, new Set(vt.list));
    [you, cpu, back] = await Promise.all([Promise.all(yi.map(id => fighter(id))), Promise.all(vt.list.map(id => fighter(id, vt.lv, null, cpuIv()))), getBack()]);
  } else if (D) {
    const [mm, tm] = await Promise.all([teamMoves(Rank.me && Rank.me.id), teamMoves(D.opp)]);
    const ov = (list, i, sp) => list[i] && list[i].species === sp ? list[i].moves : null;
    [you, cpu, back] = await Promise.all([Promise.all(D.my.map((id, i) => fighter(id, 50, ov(mm, i, id), IV.ofKey(`${Rank.me && Rank.me.id}:${id}`)))), Promise.all(D.their.map((id, i) => fighter(id, 50, ov(tm, i, id), IV.ofKey(`${D.opp}:${id}`)))), getBack()]);
  } else {
    const yi = g ? Gym.hand(g) : randomHand(5, new Set()), ci = g ? Gym.team(B.gym, new Set(yi)) : randomHand(5, new Set(yi)), cpuLv = g ? Gym.level(B.gym) : 50;
    [you, cpu, back] = await Promise.all([Promise.all(yi.map(id => fighter(id))), Promise.all(ci.map(id => fighter(id, cpuLv, null, cpuIv()))), getBack()]);
  }
  if (stale()) return;
  B.you = you; B.cpu = cpu; B.back = back;
  if (g) Gym.serverStart(B.gym); else if (L) League.stageStart(); else if (D) Duel.stageStart(); else if (TW) Tower.stageStart(); else if (!VL) Market.battleStart();
  say(g ? `Ginásio ${B.gym}: o ${foe()} quer batalhar!` : L ? `${foe()} quer batalhar!` : D ? `Duelo: ${D.nickname} quer batalhar!` : TW ? `Torre, andar ${TW.floor}: ${foe()} quer batalhar!` : VL ? (VL.story ? `Modo História: ${foe()} desafia você!` : `A ${foe()} quer batalhar! (round ${VL.round} de 3)`) : 'Uma batalha vai começar!');
  if (!reduced) await FX.intro({ cpu: foeImg('itr'), cpuName: g ? g.leader : L ? `${L.title} ${L.name}` : D ? D.nickname : TW || VL ? foe() : B.foeT.name, you: Rank.me ? avatarBody(Rank.me.avatar, 'itr') : '', youName: Rank.me ? Rank.me.nickname : 'Você' });
  if (stale()) return;
  B.ac = B.cpu[Math.floor(Math.random() * B.cpu.length)]; say(`${foe()} mandou ${B.ac.name}!`); await sendOut('cpu', B.ac);
  if (stale()) return;
  log(`<strong>${g ? `Ginásio ${B.gym} · ${esc(g.city)}!` : L ? `Liga Pokémon · luta ${B.league.stage} de 5!` : D ? `Duelo contra o time de ${esc(D.nickname)}!` : TW ? `Torre de Batalha · andar ${TW.floor}${Tower.boss(TW.floor) ? ' · CHEFE' : ''}!` : VL ? (VL.story ? `Modo História · parte ${VL.story}!` : `Equipe Eclipse · round ${VL.round} de 3!`) : 'Nova partida!'}</strong> ${esc(foe())} mandou ${esc(B.ac.name)} para o campo.`);
  if (B.you.every(f => f.iv)) log(`IVs da sua mão: ${B.you.map(f => `${esc(f.name)} <span class="iv-t ${IV.grade(f.iv).c}">${IV.grade(f.iv).n}</span>`).join(' · ')}. Toque no <b>IV</b> do seu Pokémon para ver os detalhes.`);
  if (L && B.league.stage > 1) log(`Seus Pokémon continuam com a vida da luta anterior: ${B.you.map(f => `${esc(f.name)} ${Math.max(0, f.hp)}/${f.max}`).join(' · ')}.`);
  say(`${foe()} mandou ${B.ac.name}! Escolha o seu Pokémon.`);
  B.busy = false; B.phase = 'pick'; drawAll();
}
$('#bnew').addEventListener('click', () => {
  if (B.busy) return;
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
  else if (B.duel) Duel.show();
  else if (B.vil) { const st = B.vil.story; B.vil = null; location.hash = st ? 'historia' : 'mapa'; }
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
    B.busy = false; B.ui = 'fight'; drawAll(); say(`O que ${B.ay.name} vai fazer?`); return;
  }
  const b = e.target.closest('[data-m]'); if (b && !b.disabled && !B.busy) { B.item = null; B.bagOpen = false; playTurn(B.ay.moves[+b.dataset.m]); }
});

async function chooseCard(f){
  B.bagOpen = false;
  if (B.phase === 'pick') {
    B.busy = true; B.ay = f; drawAll();
    say(`Vai, ${f.name}!`); log(`Você mandou ${esc(f.name)} para o campo.`); await sendOut('you', f);
    await sleep(300); B.busy = false; B.phase = 'move'; drawAll();
  } else if (B.phase === 'move') {
    B.busy = true; const old = B.ay;
    say(`Volte, ${old.name}! Vai, ${f.name}!`); log(`Você recolheu ${esc(old.name)} e mandou ${esc(f.name)}.`);
    if (old.dmax) endDmax('you', old, true);
    if (!reduced) await FX.recall($('#bmy'));
    B.ay = f; drawAll(); await sendOut('you', f); await sleep(300);
    await attack(B.ac, B.ay, pickMove(B.ac, B.ay), 'cpu');
    await afterTurn();
  }
}
async function playTurn(myMove){
  B.busy = true; drawAll();
  await cpuGimmick();
  const Y = B.ay, C = B.ac, cm = pickMove(C, Y);
  const yp = myMove.pr || 0, cp = cm.pr || 0;
  const yFirst = yp !== cp ? yp > cp : Y.st[5] !== C.st[5] ? Y.st[5] > C.st[5] : Math.random() < .5;
  const order = yFirst ? [[Y, C, myMove, 'you'], [C, Y, cm, 'cpu']] : [[C, Y, cm, 'cpu'], [Y, C, myMove, 'you']];
  for (const [a, d, m, side] of order) { if (a.hp <= 0 || d.hp <= 0) break; await attack(a, d, m, side); }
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
  await tickDmax();
  if (B.ac.hp <= 0) {
    const next = alive(B.cpu);
    if (!next.length) return endMatch(true);
    await sleep(400);
    B.ac = next[Math.floor(Math.random() * next.length)];
    say(`${foe()} mandou ${B.ac.name}!`); log(`${foe()} mandou ${esc(B.ac.name)} para o campo.`); await sendOut('cpu', B.ac); await sleep(300);
  }
  if (B.ay.hp <= 0) {
    if (!alive(B.you).length) return endMatch(false);
    B.phase = 'pick'; B.busy = false; say(`${B.ay.name} desmaiou. Escolha o próximo no Disco de Duelo.`); drawAll(); return;
  }
  B.phase = 'move'; B.busy = false; say(`O que ${B.ay.name} vai fazer?`); drawAll();
}
async function attack(a, d, m, side){
  if (a.dmax && !m.max) m = maxMove(m);
  const me = side === 'you' ? $('#bmy') : $('#bmc'); const them = side === 'you' ? $('#bmc') : $('#bmy');
  const flip = me.dataset.flip ? ' scaleX(-1)' : '';
  say(`${side === 'cpu' ? `${a.name} da CPU` : a.name} usou ${m.n}!`);
  if (!reduced) { PokeAnim.act(me, 'prep'); await sleep(260); me.style.transform = (side === 'you' ? 'translate(14%,-10%)' : 'translate(-14%,10%)') + flip; await sleep(260); me.style.transform = flip.trim(); }
  const missed = m.a != null && Math.random() * 100 >= m.a;
  if (!reduced) await FX.move(m, me, them).catch(() => {}); else await sleep(250);
  if (missed) { log(`${esc(a.name)} usou ${esc(m.n)}, mas errou!`); say(`${a.name} errou o ataque!`); await sleep(900); return; }
  const r = damage(a, d, m);
  d.hp = Math.max(0, d.hp - r.dmg);
  if (r.e > 0 && !reduced) { them.classList.remove('hit'); void them.offsetWidth; them.classList.add('hit'); PokeAnim.act(them, 'hit'); if (r.e > 1) FX.shake(r.e >= 4 ? 14 : 9); if (r.crit) FX.flash('#fff', .85); }
  setHP(side === 'you' ? 'cpu' : 'you', d); if (side === 'cpu') drawHand();
  let note = '';
  if (r.e === 0) note = ' <span class="nve">Não teve efeito…</span>';
  else if (r.e > 1) note = ` <span class="se">É super efetivo${r.e >= 4 ? ' (4×)' : ''}!</span>`;
  else if (r.e < 1) note = ' <span class="nve">Não é muito efetivo…</span>';
  log(`${side === 'cpu' ? 'CPU: ' : ''}${esc(a.name)} usou ${typeTag(m.t)} ${esc(m.n)} e causou ${r.dmg} de dano.${r.crit ? ' <strong>Golpe crítico!</strong>' : ''}${note}`);
  if (r.e === 0) say('Não teve efeito…'); else if (r.e > 1) say('É super efetivo!'); else if (r.e < 1) say('Não é muito efetivo…'); else if (r.crit) say('Golpe crítico!');
  await sleep(1000);
  if (d.hp <= 0) { them.style.transform = ''; them.classList.add('faint'); log(`<span class="ko">${esc(d.name)} desmaiou!</span>`); say(`${d.name} desmaiou!`); drawTeams(); await sleep(1100); }
}
function endMatch(won){
  resetGimmicks();
  if (won && !reduced) PokeAnim.act($('#bmy'), 'win');
  B.phase = 'over'; B.busy = false; drawAll();
  const f = $('#bfinal'); f.hidden = false;
  if (B.league) return League.end(won, f);
  if (B.duel) return Duel.end(won, f);
  if (B.tower) return Tower.end(won, f);
  if (B.vil) return Vil.end(won, f);
  const g = B.gym ? GYMS[B.gym - 1] : null, gi = B.gym;
  const msg = won ? [g ? `Você venceu o Líder ${g.leader}!` : 'Você venceu a partida!', 'var(--good)', `Você nocauteou os 5 Pokémon ${g ? 'do líder' : 'da CPU'} com ${alive(B.you).length} dos seus ainda de pé.`]
                  : [g ? `O Líder ${g.leader} venceu` : `${foe()} venceu a partida`, 'var(--bad)', `Todos os seus Pokémon desmaiaram. ${g ? 'O líder' : foe()} ainda tinha ${alive(B.cpu).length} de pé.`];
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
  if (won && g) Gym.won(gi).then(html => { const el = $('#bgym'); if (el) el.innerHTML = html; });
  Egg.step('battle').then(r => { const el = $('#begg'); if (el && r) el.innerHTML = Egg.line(r, 'Partida terminada'); });
  say(msg[0]);
}


// v73: tocar no IV do seu Pokémon abre os IVs da mão inteira
function showIvs(){
  if (!B.you || !B.you.length) return;
  Music.blip(880, .04);
  Pop.open('ivs', `<h2 class="rw-h">IVs DA SUA MÃO</h2><p class="rw-sub">Cada atributo tem um IV de 0 a 31. Quanto maior, mais forte: um 31 vale até +15 no atributo no nível 50. As cartas sorteadas ganham IVs novos a cada partida.</p>
    <div class="iv-list">${B.you.map(f => `<div class="iv-card${f === B.ay ? ' on' : ''}"><div class="iv-who"><img src="${S.front[f.id]}" alt=""><b>${esc(f.name)}</b></div>${IV.bars(f.iv || [31, 31, 31, 31, 31, 31])}</div>`).join('')}</div>`, 'IVs da sua mão');
}
$('#bhy').addEventListener('click', e => { if (e.target.closest('[data-ivs]')) showIvs(); });
$('#bhy').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-ivs]')) { e.preventDefault(); showIvs(); } });
