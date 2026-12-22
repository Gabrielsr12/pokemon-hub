// ---------- v81 (2026-12-22): habilidades valendo nas batalhas (pedido do Gabriel). Cada espécie (e cada Mega) luta sempre com a
// melhor habilidade dela, dos dois lados, escolhida por scripts/guia-dados.mjs com as mesmas contas da batalha: ninguém precisa
// pesquisar nem ter sorte. Dados em data/habilidades.json: p = habilidade de cada Pokémon, t = texto de cada habilidade que tem
// efeito aqui (as que dependem de itens, PP ou batalha em dupla ficam de fora). Prefixo de CSS: ha-.
// 1ª parte: contas puras (dano, precisão, velocidade), usadas também pelo Guia do Time. 2ª parte: o que acontece na batalha.
const Hab = (() => {
  let D = { p: {}, t: {} }, P = null, FL = null;
  const load = () => P || (P = Promise.all([lazy('data/habilidades.json'), lazy('data/golpes.json')]).then(([h, g]) => { D = h;
    FL = {}; for (const k in g.fl || {}) FL[k] = new Set(g.fl[k]); }).catch(() => { P = null; }));
  const slug = n => n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const K = new Map(), N = new Map();
  function names(){ if (!K.size && S.dict) for (const [i, a] of Object.entries(S.dict.abilities)) { K.set(+i, slug(a.n)); if (!N.has(slug(a.n))) N.set(slug(a.n), a.n); } }
  // habilidade de um Pokémon: { id, k: código, n: nome, d: texto, on: tem efeito aqui }
  const key = id => { names(); return D.t[id] ? K.get(+id) || '' : ''; };
  function info(pid){ const id = D.p[pid]; if (!id || !S.dict.abilities[id]) return null; return { id, k: key(id), n: S.dict.abilities[id].n, d: D.t[id] || 'Sem efeito nas batalhas do POKE HUB.', on: !!D.t[id] }; }
  const of = pid => key(D.p[pid]);
  const name = k => { names(); return k === 'balao' ? Held.name('air-balloon') : N.get(k) || ''; };
  const text = k => { names(); for (const [i, x] of K) if (x === k && D.t[i]) return D.t[i]; return ''; };
  const has = (k, m) => !!(FL && FL[k] && FL[k].has(m.id)) && !m.max;

  // ----- campo: clima (5 turnos) e terreno (5 turnos)
  const F = { w: null, wn: 0, t: null, tn: 0 };
  const WX = { sun: ['SOL FORTE', '#ffb13d', 'O sol ficou forte!', 'O sol voltou ao normal.'], rain: ['CHUVA', '#5aa9ff', 'Começou a chover!', 'A chuva parou.'],
    sand: ['TEMPESTADE DE AREIA', '#d9b36a', 'Uma tempestade de areia começou!', 'A tempestade de areia passou.'], snow: ['NEVE', '#a8e6ff', 'Começou a nevar!', 'A neve parou.'],
    wind: ['VENTO FORTE', '#9be8c0', 'Ventos misteriosos protegem os Voadores!', 'O vento misterioso parou.'] };
  const TX = { electric: ['CAMPO ELÉTRICO', '#ffe14d', 'O Campo Elétrico tomou conta do chão!', 'O Campo Elétrico sumiu.'], grassy: ['CAMPO GRAMADO', '#7be07b', 'O Campo Gramado cresceu no chão!', 'O Campo Gramado sumiu.'],
    psychic: ['CAMPO PSÍQUICO', '#ff9ad5', 'O Campo Psíquico tomou conta do chão!', 'O Campo Psíquico sumiu.'], misty: ['CAMPO DE NÉVOA', '#ffc4e8', 'O Campo de Névoa cobriu o chão!', 'O Campo de Névoa sumiu.'] };
  const SETW = { drought: 'sun', orichalcumpulse: 'sun', desolateland: 'sun', drizzle: 'rain', primordialsea: 'rain', sandstream: 'sand', snowwarning: 'snow', deltastream: 'wind' };
  const SETT = { electricsurge: 'electric', hadronengine: 'electric', grassysurge: 'grassy', psychicsurge: 'psychic', mistysurge: 'misty' };

  // ----- grupos
  const BREAK = new Set(['moldbreaker', 'teravolt', 'turboblaze']), FIRM = new Set(['shadowshield', 'prismarmor', 'fullmetalbody']);
  const ABSORB = { water: ['waterabsorb', 'dryskin', 'stormdrain'], electric: ['voltabsorb', 'lightningrod', 'motordrive'], grass: ['sapsipper'], fire: ['flashfire', 'wellbakedbody'], ground: ['levitate', 'eartheater', 'eelevate'] };
  const ATE = { refrigerate: 'ice', pixilate: 'fairy', aerilate: 'flying', galvanize: 'electric', dragonize: 'dragon' };
  const PINCH = { overgrow: 'grass', blaze: 'fire', torrent: 'water', swarm: 'bug' };
  const TYPEUP = { steelworker: ['steel', 1.5], steelyspirit: ['steel', 1.5], transistor: ['electric', 1.3], dragonsmaw: ['dragon', 1.5], rockypayload: ['rock', 1.5], firemane: ['fire', 1.5], waterbubble: ['water', 2] };
  const NOFEAR = new Set(['innerfocus', 'oblivious', 'owntempo', 'scrappy', 'guarddog', 'clearbody', 'whitesmoke', 'fullmetalbody', 'hypercutter', 'mirrorarmor', 'contrary', 'defiant', 'competitive', 'rattled']);
  // habilidade que está valendo: o Neutralizing Gas do outro desliga
  const act = (f, foe) => !f || !f.ab ? '' : foe && foe.ab === 'neutralizinggas' && f.ab !== 'neutralizinggas' ? '' : f.ab;
  const ground = (f, k) => !(f.types.includes('flying') || k === 'levitate' || k === 'eelevate' || f.it === 'air-balloon');
  const calm = (a, d) => [a, d].some(x => x === 'cloudnine' || x === 'airlock');
  const second = (i, m) => !m.max && !!(i.flinch || (i.cat === 4 && i.ail && i.ailC) || (i.cat === 6 && i.stats.length) || (i.cat === 7 && i.statC && i.stats.some(s => s[1] > 0)));
  const best = f => { let k = 1; for (let i = 2; i < 6; i++) if (Golpe.stat(f, i) > Golpe.stat(f, k)) k = i; return k; };
  const charged = (f, k, W, T) => k === 'protosynthesis' && W === 'sun' || k === 'quarkdrive' && T === 'electric' ? best(f) : 0;

  // tudo o que as habilidades, o clima e o terreno mudam num golpe de a em d. o.fl = campo (padrão: o da batalha), o.pr = prioridade
  function calc(a, d, m, o = {}){
    const A = act(a, d), D0 = act(d, a), B0 = BREAK.has(A) && !FIRM.has(D0) ? '' : D0, fl = o.fl || F;
    const W0 = calm(A, D0) ? null : fl.w, W = A === 'megasol' ? 'sun' : W0, T = fl.t;
    const st = m.c === 'status' && !m.max, ph = m.c === 'physical' || (m.max && m.c === 'status'), i = m.max || !m.id ? Golpe.info(null) : Golpe.info(m);
    const x = { t: m.t, e: 1, pow: 1, atk: 1, def: 1, fin: 1, stab: 1, crit: i.crit, critX: 1.5, noCrit: false, burn: true, block: '', touch: false, sec: true, uA: false, uD: false, A, D: B0 };
    if (!m.max && m.t === 'normal' && ATE[A] && !st) { x.t = ATE[A]; x.pow *= 1.2; }
    else if (A === 'normalize' && !st && !m.max) { x.t = 'normal'; if (m.t !== 'normal') x.pow *= 1.2; }
    else if (A === 'liquidvoice' && has('s', m)) x.t = 'water';
    const t = x.t; x.touch = has('c', m) && A !== 'longreach';
    // vantagem de tipo
    const row = S.dict.chart[t] || {}, seen = A === 'scrappy' || A === 'mindseye';
    for (const dt of d.types) { let v = row[dt] ?? 1; if (!v && seen && dt === 'ghost' && (t === 'normal' || t === 'fighting')) v = 1; if (v > 1 && W === 'wind' && dt === 'flying') v = 1; x.e *= v; }
    const foeHit = !st || !(i.target === 7 || i.target === 13);
    if (foeHit && ABSORB[t] && ABSORB[t].includes(B0) && !(st && t === 'ground')) { x.block = B0; x.e = 0; }
    else if (!st && t === 'ground' && d.it === 'air-balloon' && !o.guide) { x.block = 'balao'; x.e = 0; }
    else if (B0 === 'soundproof' && has('s', m) || B0 === 'bulletproof' && has('u', m) || B0 === 'windrider' && has('w', m) && foeHit) { x.block = B0; x.e = 0; }
    else if (['dazzling', 'queenlymajesty', 'armortail'].includes(B0) && (o.pr || 0) > 0 && foeHit) { x.block = B0; x.e = 0; }
    else if (st && foeHit && D0 === 'goodasgold') { x.block = D0; x.e = 0; }
    else if (!st && B0 === 'wonderguard' && m.id && x.e <= 1) { x.block = B0; x.e = 0; }
    else if (B0 === 'damp' && Golpe.SELFKO.has(m.id)) { x.block = B0; x.e = 0; }
    if (T === 'psychic' && (o.pr || 0) > 0 && foeHit && ground(d, D0) && x.e) { x.block = 'campo'; x.e = 0; }
    if (st) return x;
    const full = d.hp >= d.max, low = a.hp <= a.max / 3;
    if (B0 === 'terashell' && full && x.e >= 1) x.e = .5;
    // tipo próprio
    const own = (A === 'protean' || A === 'libero') && !a.prot && m.id ? [t] : a.types;
    x.stab = own.includes(t) ? (A === 'adaptability' ? 2 : 1.5) : 1;
    // quem ataca
    const P = m.p || 0;
    if (PINCH[A] === t && low) x.atk *= 1.5;
    if (TYPEUP[A] && TYPEUP[A][0] === t) x.atk *= TYPEUP[A][1];
    if (a.ff && t === 'fire') x.atk *= 1.5;
    if (a.charged && t === 'electric') x.pow *= 2;
    if (A === 'ironfist' && has('p', m)) x.pow *= 1.2; else if (A === 'strongjaw' && has('b', m)) x.pow *= 1.5; else if (A === 'megalauncher' && has('a', m)) x.pow *= 1.5;
    else if (A === 'toughclaws' && x.touch) x.pow *= 1.3; else if (A === 'sharpness' && has('l', m)) x.pow *= 1.5; else if (A === 'punkrock' && has('s', m)) x.pow *= 1.3;
    else if (A === 'technician' && P <= 60 && !m.max) x.pow *= 1.5; else if (A === 'reckless' && i.drain < 0) x.pow *= 1.2;
    else if (A === 'sheerforce' && second(i, m)) { x.pow *= 1.3; x.sec = false; } else if (A === 'sandforce' && W === 'sand' && ['rock', 'ground', 'steel'].includes(t)) x.pow *= 1.3;
    else if (A === 'analytic' && o.last) x.pow *= 1.3; else if (A === 'toxicboost' && ph && (a.status === 'psn' || a.status === 'tox')) x.pow *= 1.5; else if (A === 'flareboost' && !ph && a.status === 'brn') x.pow *= 1.5;
    else if (A === 'supremeoverlord') x.pow *= 1 + .1 * Math.min(5, a.down || 0); else if (A === 'parentalbond' && !i.minH && !m.max) x.fin *= 1.25;
    const aura = t === 'dark' ? 'darkaura' : t === 'fairy' ? 'fairyaura' : '';
    if (aura && (A === aura || D0 === aura)) x.pow *= A === 'aurabreak' || D0 === 'aurabreak' ? .75 : 1.33;
    if ((A === 'hugepower' || A === 'purepower') && ph) x.atk *= 2; else if (A === 'hustle' && ph) x.atk *= 1.5; else if (A === 'gorillatactics' && ph) x.atk *= 1.5;
    else if (A === 'defeatist' && a.hp <= a.max / 2) x.atk *= .5; else if (A === 'slowstart' && ph && (a.slow || 0) < 5) x.atk *= .5;
    else if (A === 'orichalcumpulse' && ph && W === 'sun') x.atk *= 4 / 3; else if (A === 'hadronengine' && !ph && T === 'electric') x.atk *= 4 / 3;
    else if (A === 'solarpower' && !ph && W === 'sun') x.atk *= 1.5; else if (A === 'flowergift' && ph && W === 'sun') x.atk *= 1.5; else if (A === 'stakeout' && d.fresh) x.atk *= 2;
    if (A === 'guts') { x.burn = false; if (a.status && ph) x.atk *= 1.5; }
    const ca = charged(a, A, W, T), cd = charged(d, D0, W0, T);
    if (ca && ca === (ph ? 1 : 3)) x.atk *= 1.3;
    if (cd && cd === (ph ? 2 : 4)) x.def *= 1.3;
    if (ph ? D0 === 'tabletsofruin' && A !== 'tabletsofruin' : D0 === 'vesselofruin' && A !== 'vesselofruin') x.atk *= .75;
    if (ph ? A === 'swordofruin' && D0 !== 'swordofruin' : A === 'beadsofruin' && D0 !== 'beadsofruin') x.def *= .75;
    // quem defende
    if (B0 === 'thickfat' && (t === 'fire' || t === 'ice') || B0 === 'heatproof' && t === 'fire' || B0 === 'waterbubble' && t === 'fire' || B0 === 'purifyingsalt' && t === 'ghost') x.atk *= .5;
    else if (B0 === 'dryskin' && t === 'fire') x.pow *= 1.25;
    else if (B0 === 'furcoat' && ph) x.def *= 2; else if (B0 === 'marvelscale' && ph && d.status) x.def *= 1.5; else if (B0 === 'grasspelt' && ph && T === 'grassy') x.def *= 1.5; else if (B0 === 'flowergift' && !ph && W === 'sun') x.def *= 1.5;
    else if (B0 === 'icescales' && !ph) x.fin *= .5; else if (B0 === 'punkrock' && has('s', m)) x.fin *= .5; else if (B0 === 'auraguard' && x.touch) x.fin *= .5;
    else if (B0 === 'fluffy') x.fin *= (x.touch ? .5 : 1) * (t === 'fire' ? 2 : 1);
    else if ((B0 === 'multiscale' || B0 === 'shadowshield') && full) x.fin *= .5; else if ((B0 === 'filter' || B0 === 'solidrock' || B0 === 'prismarmor') && x.e > 1) x.fin *= .75;
    if (A === 'tintedlens' && x.e < 1) x.fin *= 2; else if (A === 'neuroforce' && x.e > 1) x.fin *= 1.25;
    // clima e terreno
    if (W === 'sun') x.fin *= t === 'fire' ? 1.5 : t === 'water' ? .5 : 1; else if (W === 'rain') x.fin *= t === 'water' ? 1.5 : t === 'fire' ? .5 : 1;
    else if (W === 'sand' && !ph && d.types.includes('rock')) x.def *= 1.5; else if (W === 'snow' && ph && d.types.includes('ice')) x.def *= 1.5;
    if (T && ground(a, A) && (T === 'electric' && t === 'electric' || T === 'grassy' && t === 'grass' || T === 'psychic' && t === 'psychic')) x.pow *= 1.3;
    if (T === 'misty' && t === 'dragon' && ground(d, D0)) x.pow *= .5;
    // críticos e estágios
    if (A === 'superluck') x.crit++; if (A === 'sniper') x.critX = 2.25; if (A === 'merciless' && (d.status === 'psn' || d.status === 'tox')) x.crit = 3;
    x.noCrit = B0 === 'battlearmor' || B0 === 'shellarmor'; x.uA = B0 === 'unaware'; x.uD = A === 'unaware';
    if (a.it || d.it) Held.calc(a, d, m, x, ph);   // v83: itens que eles seguram (segura.js)
    return x;
  }
  // multiplicador da precisão (Infinity = nunca erra)
  function acc(a, d, m, fl = F){
    const A = act(a, d), D0 = act(d, a), D1 = BREAK.has(A) ? '' : D0, W = calm(A, D0) ? null : fl.w;
    if (A === 'noguard' || D0 === 'noguard') return Infinity;
    let v = 1;
    if (!m.max && (m.id === 87 || m.id === 542)) { if (W === 'rain') return Infinity; if (W === 'sun') v *= .5 / .7; }
    if (!m.max && m.id === 59 && W === 'snow') return Infinity;
    if (A === 'compoundeyes') v *= 1.3; if (A === 'victorystar') v *= 1.1; if (A === 'hustle' && m.c === 'physical') v *= .8;
    if (D1 === 'sandveil' && W === 'sand' || D1 === 'snowcloak' && W === 'snow') v *= .8; if (D1 === 'tangledfeet' && d.conf) v *= .5; if (D1 === 'wonderskin' && m.c === 'status') v *= .5; if (d.it === 'bright-powder') v *= .9;
    return v;
  }
  const seesAll = k => ['unaware', 'keeneye', 'illuminate', 'mindseye'].includes(k);
  function speed(f, foe, fl = F){
    const k = act(f, foe), W = calm(k, act(foe, f)) ? null : fl.w; let v = Golpe.stat(f, 5);
    if (k === 'swiftswim' && W === 'rain' || k === 'chlorophyll' && W === 'sun' || k === 'sandrush' && W === 'sand' || k === 'slushrush' && W === 'snow' || k === 'surgesurfer' && fl.t === 'electric') v *= 2;
    else if (k === 'quickfeet' && f.status) v *= f.status === 'par' ? 3 : 1.5; else if (k === 'slowstart' && (f.slow || 0) < 5) v *= .5;
    if (charged(f, k, W, fl.t) === 5) v *= 1.5; if (f.it === 'choice-scarf' && !f.dmax) v *= 1.5;
    return Math.floor(v);
  }
  function prio(f, foe, m){
    if (!m) return 0; const k = act(f, foe); let p = m.pr || 0;
    if (k === 'prankster' && m.c === 'status' && !f.dmax) p++; else if (k === 'galewings' && m.t === 'flying' && f.hp >= f.max) p++; else if (k === 'triage' && has('h', m)) p += 3;
    return p;
  }
  // golpe de estado de quem tem Prankster não pega em Sombrio
  const prankBlock = (a, d, m) => act(a, d) === 'prankster' && m.c === 'status' && d.types.includes('dark');
  // estados que a habilidade não deixa pegar (a = quem causou)
  const NOST = { limber: ['par'], insomnia: ['slp'], vitalspirit: ['slp'], sweetveil: ['slp'], immunity: ['psn', 'tox'], pastelveil: ['psn', 'tox'], waterveil: ['brn'], waterbubble: ['brn'], thermalexchange: ['brn'], magmaarmor: ['frz'] };
  function noStatus(d, st, a){
    const k0 = act(d, a), k = a && a !== d && BREAK.has(act(a, d)) ? '' : k0, W = calm(k0, act(a, d)) ? null : F.w;
    if (st !== 'conf') {
      if (k0 === 'comatose' || k === 'purifyingsalt' || (NOST[k] || []).includes(st) || k === 'leafguard' && W === 'sun' || k === 'flowerveil' && d.types.includes('grass')) return true;
      if (ground(d, k0) && (F.t === 'misty' || F.t === 'electric' && st === 'slp')) return true;
    } else if (k === 'owntempo' || F.t === 'misty' && ground(d, k0)) return true;
    return false;
  }
  const corrodes = a => !!a && act(a) === 'corrosion';

  // ---------- Guia do Time: o que a habilidade muda ao entrar numa luta 1 contra 1 (campo e estágios)
  const NOFIELD = { w: null, t: null };
  function duelField(a, d){ const w = SETW[a.ab] || SETW[d.ab], t = SETT[a.ab] || SETT[d.ab]; return w || t ? { w: w || null, t: t || null } : NOFIELD; }
  const duelAtk = (a, d, ph) => ph && d.ab === 'intimidate' && !NOFEAR.has(a.ab) ? 2 / 3 : ph && a.ab === 'intrepidsword' ? 1.5 : 1;

  // ---------- batalha
  const foeOf = f => f === B.ay ? B.ac : B.ay;
  const on = f => act(f, foeOf(f));
  const is = (f, ...l) => l.includes(on(f));
  const wx = () => B.ay && B.ac && calm(on(B.ay), on(B.ac)) ? null : F.w;
  const safe = f => is(f, 'magicguard');
  // faixa com o nome da habilidade, do lado de quem usou
  function pop(f, k = f.ab, label = ''){
    const el = $('#hapop'); if (!el || !k) return; Replay.rec.add('p', sideOf(f), f.name, label || name(k));
    el.className = 'ha-pop ' + sideOf(f); el.innerHTML = `<small>${esc(f.name)}</small><b>${esc(label || name(k))}</b>`; el.hidden = false;
    el.getAnimations().forEach(x => x.cancel());
    el.animate([{ opacity: 0, transform: reduced ? 'none' : `translateX(${sideOf(f) === 'you' ? -40 : 40}px)` }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, transform: 'none', offset: .85 }, { opacity: 0, transform: 'none' }], { duration: 1700 }).finished.then(() => { el.hidden = true; }).catch(() => {});
  }
  const tell = (f, t, k = f.ab, ms = 900) => { pop(f, k); return note(t, `<span class="ha-l">${esc(name(k))}</span> ${esc(t)}`, ms); };
  function drawField(){
    const el = $('#hafield'); if (!el) return; Replay.rec.sky(F); const o = [];
    if (F.w) o.push(`<span style="--c:${WX[F.w][1]}">${WX[F.w][0]} <b>${F.wn}</b></span>`); if (F.t) o.push(`<span style="--c:${TX[F.t][1]}">${TX[F.t][0]} <b>${F.tn}</b></span>`);
    el.innerHTML = o.join(''); el.hidden = !o.length; $('#bfield').dataset.w = F.w || ''; $('#bfield').dataset.t = F.t || '';
  }
  function reset(){ F.w = F.t = null; F.wn = F.tn = 0; drawField(); const p = $('#hapop'); if (p) p.hidden = true; }
  async function weather(f, w){ if (F.w === w) return; F.w = w; F.wn = 5; drawField(); await tell(f, WX[w][2]); await forecast(); }
  async function terrain(f, t){ if (F.t === t) return; F.t = t; F.tn = 5; drawField(); await tell(f, TX[t][2]); }

  // muda de forma sem perder os PS (Aegislash, Darmanitan, Wishiwashi...)
  const byBase = (sp, end) => { const r = (S.index || []).find(r => r[2] === sp && r[7].endsWith(end)); return r && S.front[r[0]] ? r : null; };
  const save = f => { if (!f.f0) f.f0 = { id: f.id, name: f.name, types: f.types, st: f.st, raw: f.raw, moves: f.moves, ab: f.ab }; };
  async function form(f, r, msg){
    if (!r || f.id === r[0] || f.dmax) return; save(f);
    f.id = r[0]; f.types = r[3]; f.raw = r[4]; const hp = f.st[0]; f.st = r[4].map((b, i) => lvStat(b, i, f.lv, f.iv ? f.iv[i] : 31)); f.st[0] = hp;
    if (!reduced) bump(f, '#ffffff'); showMon(sideOf(f), f); await tell(f, msg);
  }
  async function forecast(){ for (const f of [B.ay, B.ac]) if (f && f.hp > 0 && is(f, 'forecast') && f.base === 351) { const w = wx(), r = { sun: 10013, rain: 10014, snow: 10015 }[w]; await form(f, S.byId.get(r || 351), 'Castform mudou com o clima!'); } }
  // volta ao normal ao sair do campo (Mummy, cópia do Ditto, formas)
  function leave(f){
    if (!f) return;
    if (f.f0) { Object.assign(f, f.f0); delete f.f0; }
    f.ab = f.ab0 || ''; f.ff = f.charged = f.prot = f.fresh = false; f.slow = 0; f.lock = f.dis = null; f.loaf = false; f.pend = false;
  }
  function clear(f){ leave(f); f.it = f.it0 || ''; f.busted = f.hero = false; f.id = f.base; }
  // antes de recolher: Regenerator, Natural Cure, Palafin
  async function out(f){
    if (f.hp <= 0) return;
    if (is(f, 'regenerator') && f.hp < f.max) { f.hp = Math.min(f.max, f.hp + Math.floor(f.max / 3)); await tell(f, `${f.name} recuperou PS ao sair!`); }
    else if (is(f, 'naturalcure') && f.status) { f.status = null; f.toxN = 0; await tell(f, `${f.name} se curou ao sair!`); }
    else if (is(f, 'zerotohero')) f.hero = true;
  }
  // entrada: os dois precisam estar em campo; o mais rápido age primeiro
  async function enter(){
    const l = [B.ay, B.ac].filter(f => f && f.hp > 0); if (l.length < 2) return;
    l.sort((a, b) => speed(b, foeOf(b)) - speed(a, foeOf(a)));
    for (const f of l) if (f.pend) { f.pend = false; await arrive(f); }
    drawAll();
  }
  async function arrive(f){
    const d = foeOf(f); let k = on(f); if (!k || f.hp <= 0) return;
    if (k === 'trace' && d.ab && !['trace', 'imposter', 'wonderguard', 'stancechange', 'schooling', 'disguise', 'zerotohero', 'terashift', 'neutralizinggas', 'comatose', 'shieldsdown', 'zenmode', 'powerconstruct', 'iceface', 'forecast'].includes(d.ab)) { pop(f, 'trace'); f.ab = d.ab; k = on(f); await note(`${f.name} copiou ${name(f.ab)} de ${d.name}!`); if (!k) return; }
    if (k === 'imposter' && !f.dmax && !d.dmax) { save(f); f.types = d.types; f.raw = d.raw; f.st = [f.st[0], ...d.st.slice(1)]; f.moves = d.moves; f.id = d.id; f.stg = { ...(d.stg || Golpe.stages()) }; showMon(sideOf(f), f); await tell(f, `${f.name} virou uma cópia de ${d.name}!`, 'imposter'); f.ab = d.ab === 'imposter' ? '' : d.ab; k = on(f); if (!k) return; }
    if (SETW[k]) await weather(f, SETW[k]); if (SETT[k]) await terrain(f, SETT[k]);
    if (k === 'neutralizinggas') await tell(f, 'Um gás anulou as habilidades!');
    else if (BREAK.has(k)) await tell(f, `${f.name} ignora a habilidade do alvo!`, k, 700);
    else if (k === 'intimidate') { await tell(f, `${f.name} intimidou ${d.name}!`, k, 600); await scare(d, f); }
    else if (k === 'supersweetsyrup') { pop(f); await stats(d, [[8, -1]], f); }
    else if (k === 'download') { pop(f); await stats(f, [[Golpe.stat(d, 2) < Golpe.stat(d, 4) ? 2 : 4, 1]]); }
    else if (k === 'intrepidsword') { pop(f); await stats(f, [[2, 1]]); } else if (k === 'dauntlessshield') { pop(f); await stats(f, [[3, 1]]); }
    else if (k === 'slowstart') await tell(f, `${f.name} está pegando o ritmo: Ataque e Velocidade pela metade por 5 turnos.`);
    else if (k === 'supremeoverlord') { f.down = (sideOf(f) === 'you' ? B.you : B.cpu).filter(x => x.hp <= 0).length; if (f.down) await tell(f, `${f.name} ganhou a força de ${f.down} aliado${f.down > 1 ? 's' : ''} caído${f.down > 1 ? 's' : ''}!`); }
    else if (k === 'zerotohero' && f.hero) await form(f, byBase(964, '-hero'), `${f.name} voltou como herói!`);
    else if (k === 'iceface' && f.busted) await form(f, byBase(875, '-noice'), 'A cabeça de gelo continua quebrada!');
    else if (k === 'terashift') { await form(f, byBase(1024, '-terastal'), 'Terapagos mudou para a Forma Terastal!'); f.ab = 'terashell'; }
    else if ((k === 'protosynthesis' || k === 'quarkdrive') && charged(f, k, wx(), F.t)) await tell(f, `${['', 'Ataque', 'Defesa', 'At. Esp.', 'Def. Esp.', 'Velocidade'][best(f)]} de ${f.name} ficou mais forte!`);
    await shape(f); await forecast();
  }
  async function scare(d, a){
    const k = on(d);
    if (k === 'guarddog') { pop(d); return stats(d, [[2, 1]]); }
    if (['innerfocus', 'oblivious', 'owntempo', 'scrappy'].includes(k)) return tell(d, `${d.name} não se intimidou!`);
    await stats(d, [[2, -1]], a);
    if (k === 'rattled') { pop(d); await stats(d, [[6, 1]]); }
  }
  // formas que dependem dos PS
  async function shape(f){
    if (!f || f.hp <= 0 || f.dmax) return; const k = on(f), p = f.hp / f.max;
    if (k === 'schooling' && f.base === 746) await form(f, p > .25 ? byBase(746, '-school') : S.byId.get(746), p > .25 ? 'Wishiwashi formou um cardume!' : 'O cardume se desfez!');
    else if (k === 'zenmode' && f.base === 555) await form(f, p <= .5 ? byBase(555, 'darmanitan-zen') : S.byId.get(555), p <= .5 ? 'Darmanitan entrou no Modo Zen!' : 'Darmanitan saiu do Modo Zen!');
    else if (k === 'shieldsdown' && f.base === 774 && p <= .5) await form(f, byBase(774, 'minior-red'), 'O escudo de Minior quebrou!');
    else if (k === 'powerconstruct' && f.base === 718 && p <= .5) await form(f, byBase(718, '-complete'), 'Zygarde mudou para a Forma Completa!');
  }

  // mudança de atributos: devolve a lista já corrigida (by = quem causou, quando foi o adversário)
  async function stages(f, list, by){
    const k = by && by !== f && BREAK.has(on(by)) ? '' : on(f);
    if (k === 'contrary') return list.map(([i, n]) => [i, -n]); if (k === 'simple') return list.map(([i, n]) => [i, n * 2]);
    if (!by || by === f || !list.some(([, n]) => n < 0)) return list;
    const not = i => ['clearbody', 'whitesmoke', 'fullmetalbody'].includes(k) || k === 'flowerveil' && f.types.includes('grass') || k === 'hypercutter' && i === 2 || k === 'bigpecks' && i === 3 || ['keeneye', 'illuminate', 'mindseye'].includes(k) && i === 7;
    if (k === 'mirrorarmor') { const back = list.filter(([, n]) => n < 0); await tell(f, `${f.name} devolveu a queda de atributos!`, k, 600); await stats(by, back); return list.filter(([, n]) => n > 0); }
    const left = list.filter(([i, n]) => n > 0 || !not(i));
    if (left.length < list.length) await tell(f, `Os atributos de ${f.name} não caem!`);
    return left;
  }
  async function afterStages(f, list, by){
    if (f.hp <= 0) return;
    if (by && by !== f) for (const [, n] of list) if (n < 0) { if (is(f, 'defiant')) { pop(f); await stats(f, [[2, 2]]); } else if (is(f, 'competitive')) { pop(f); await stats(f, [[4, 2]]); } }
    const o = foeOf(f), up = list.filter(([, n]) => n > 0); if (up.length && o && o.hp > 0 && is(o, 'opportunist') && !f.copying) { o.copying = true; pop(o); await stats(o, up); o.copying = false; }
  }

  // golpe barrado pela habilidade: cura, sobe atributo ou só não afeta
  async function blocked(d, k){
    if (k === 'balao') return Held.tell(d, `${d.name} está flutuando: golpes de Terra não pegam!`, 'air-balloon');
    if (k === 'campo') return note(`O Campo Psíquico protegeu ${d.name}!`);
    if (['waterabsorb', 'voltabsorb', 'dryskin', 'eartheater'].includes(k)) { pop(d, k); if (d.hp >= d.max) return tell(d, `${d.name} absorveu o golpe!`, k); return heal(d, d.max / 4, 'absorveu o golpe e recuperou PS'); }
    if (k === 'flashfire') { d.ff = true; return tell(d, `O fogo deixou ${d.name} mais forte!`, k); }
    const up = { lightningrod: [4, 1], stormdrain: [4, 1], motordrive: [6, 1], sapsipper: [2, 1], wellbakedbody: [3, 2], windrider: [2, 1] }[k];
    await tell(d, `Não afeta ${d.name}!`, k, up ? 500 : 900); if (up) await stats(d, [up]);
  }
  // antes de tirar os PS: Sturdy, Disguise e Ice Face
  function guard(a, d, m, r){
    if (!r.dmg) return ''; const k = BREAK.has(on(a)) ? '' : on(d);
    if (k === 'disguise' && !d.busted) { d.busted = true; r.dmg = Math.min(d.hp - 1, Math.floor(d.max / 8)); return 'disguise'; }
    if (k === 'iceface' && !d.busted && m.c === 'physical') { d.busted = true; r.dmg = 0; return 'iceface'; }
    if (k === 'sturdy' && d.hp >= d.max && r.dmg >= d.hp && d.max > 1) { r.dmg = d.hp - 1; return 'sturdy'; }
    if (d.it === 'focus-sash' && d.hp >= d.max && r.dmg >= d.hp && d.max > 1) { d.it = ''; r.dmg = d.hp - 1; return 'sash'; }
    return '';
  }
  async function guarded(d, k){
    if (k === 'sash') return Held.tell(d, `${d.name} aguentou por um fio!`, 'focus-sash');
    if (k === 'sturdy') return tell(d, `${d.name} aguentou firme!`, k);
    if (k === 'disguise') { const r = byBase(778, 'mimikyu-busted'); if (d.base === 778 && r && !d.dmax) { d.id = r[0]; showMon(sideOf(d), d); } return tell(d, 'O disfarce levou o golpe!', k); }
    if (d.base === 875) return form(d, byBase(875, '-noice'), 'A cabeça de gelo levou o golpe!'); return tell(d, 'O gelo levou o golpe!', k);
  }
  const roll = p => Math.random() < p;
  // antes de atacar: Protean, Stance Change
  async function before(a, m){
    const k = on(a);
    if (is(a, 'protean', 'libero') && !a.prot && m.t && !a.dmax && !(a.types.length === 1 && a.types[0] === m.t)) { save(a); a.prot = true; a.types = [m.t]; await tell(a, `${a.name} virou do tipo ${TYPE_PT[m.t] || m.t}!`, k, 700); }
    if (k === 'stancechange' && a.base === 681) { if (m.c !== 'status') await form(a, byBase(681, '-blade'), 'Aegislash mudou para a Forma Lâmina!'); else if (Golpe.PROTECT.has(m.id)) await form(a, S.byId.get(681), 'Aegislash mudou para a Forma Escudo!'); }
    if ((k === 'gorillatactics' || Held.choice(a)) && !a.dmax && !a.lock) a.lock = m.id;
  }
  // depois do dano: efeitos de contato, de quem bateu e de quem apanhou
  async function after(a, d, m, r, x, total, was){
    const A = on(a), k = BREAK.has(A) && !FIRM.has(on(d)) ? '' : on(d), up = d.hp > 0, t = x.t, ph = m.c === 'physical', phb = d.max / 2;
    if (a.charged && t === 'electric') a.charged = false;
    if (x.touch && a.hp > 0) {
      const st = { static: 'par', flamebody: 'brn', poisonpoint: 'psn' }[k];
      if (st && roll(.3) && !a.status && !Golpe.immune(st, a) && !noStatus(a, st, d)) { pop(d); await inflict(a, st, null, true, d); }
      else if (k === 'effectspore' && roll(.3) && !a.status && !a.types.includes('grass') && !is(a, 'overcoat')) { const s = ['par', 'psn', 'slp'][Math.floor(Math.random() * 3)]; if (!Golpe.immune(s, a) && !noStatus(a, s, d)) { pop(d); await inflict(a, s, null, true, d); } }
      else if ((k === 'roughskin' || k === 'ironbarbs') && !safe(a)) { pop(d); await hurt(a, a.max / 8, 'se machucou ao tocar!'); }
      else if (k === 'gooey' || k === 'tanglinghair') { pop(d); await stats(a, [[6, -1]], d); }
      else if (k === 'aftermath' && !up && !safe(a)) { pop(d); await hurt(a, a.max / 4, 'foi pego na explosão!'); }
      else if ((k === 'mummy' || k === 'lingeringaroma') && a.ab !== k && a.ab) { a.ab = k; await tell(d, `A habilidade de ${a.name} virou ${name(k)}!`, k); }
      else if (k === 'wanderingspirit' && a.ab && a.ab !== k) { d.ab = a.ab; a.ab = k; await tell(d, 'Os dois trocaram de habilidade!', k); }
      if (A === 'poisontouch' && up && roll(.3) && !d.status && k !== 'shielddust') { pop(a); await inflict(d, 'psn', null, true, a); }
    }
    if (A === 'toxicchain' && up && roll(.3) && !d.status && k !== 'shielddust') { pop(a); await inflict(d, 'tox', null, true, a); }
    if (k === 'spicyspray' && a.hp > 0 && !a.status && !Golpe.immune('brn', a) && !noStatus(a, 'brn', d)) { pop(d); await inflict(a, 'brn', null, true, d); }
    if (k === 'innardsout' && !up && a.hp > 0 && !safe(a)) { pop(d); await hurt(a, total, 'levou o mesmo dano de volta!'); }
    if (k === 'cursedbody' && a.hp > 0 && !a.dis && !m.max && roll(.3)) { a.dis = { id: m.id, n: 4 }; await tell(d, `${m.n} de ${a.name} foi travado por 3 turnos!`, k); }
    if (up) {
      const s = k === 'stamina' ? [[3, 1]] : k === 'weakarmor' && ph ? [[3, -1], [6, 2]] : k === 'justified' && t === 'dark' ? [[2, 1]] : k === 'rattled' && ['bug', 'dark', 'ghost'].includes(t) ? [[6, 1]]
        : k === 'steamengine' && (t === 'fire' || t === 'water') ? [[6, 6]] : k === 'watercompaction' && t === 'water' ? [[3, 2]] : k === 'thermalexchange' && t === 'fire' ? [[2, 1]]
        : k === 'berserk' && was > phb && d.hp <= phb ? [[4, 1]] : k === 'angershell' && was > phb && d.hp <= phb ? [[2, 1], [4, 1], [6, 1], [3, -1], [5, -1]] : k === 'angerpoint' && r.crit ? [[2, 12]] : null;
      if (s) { pop(d); await stats(d, s); }
      else if (k === 'cottondown' && a.hp > 0) { pop(d); await stats(a, [[6, -1]], d); }
      else if (k === 'electromorphosis' || k === 'windpower' && has('w', m)) { d.charged = true; await tell(d, `${d.name} ficou carregado de energia!`, k); }
      else if (k === 'colorchange' && !d.types.includes(t) && t !== '???') { save(d); d.types = [t]; await tell(d, `${d.name} virou do tipo ${TYPE_PT[t] || t}!`, k); }
      await shape(d);
    }
    if (k === 'sandspit') await weather(d, 'sand'); else if (k === 'seedsower') await terrain(d, 'grassy');
  }
  // nocaute: Moxie, Beast Boost, Soul-Heart, Battle Bond
  async function ko(a, d){
    if (d.hp > 0 || a.hp <= 0 || !alive(sideOf(d) === 'you' ? B.you : B.cpu).length) return; const k = on(a);
    const s = ['moxie', 'chillingneigh'].includes(k) ? [[2, 1]] : ['grimneigh', 'soulheart'].includes(k) ? [[4, 1]] : k === 'asone' ? [[a.st[1] > a.st[3] ? 2 : 4, 1]] : k === 'battlebond' ? [[2, 1], [4, 1], [6, 1]]
      : k === 'beastboost' || k === 'eelevate' ? [[1 + a.st.slice(1).indexOf(Math.max(...a.st.slice(1))) + 1, 1]] : null;
    if (s) { pop(a); await stats(a, s); }
  }
  // fim do turno: clima, terreno e habilidades (o veneno e a queimadura ficam em endOfTurn, batalha.js)
  async function turnEnd(){
    const l = [B.ay, B.ac], both = l.every(f => f && f.hp > 0);
    if (F.w) {
      if (--F.wn <= 0) { const w = F.w; F.w = null; drawField(); await note(WX[w][3]); await forecast(); }
      else drawField();
    }
    const W = wx();
    for (const f of l) {
      if (!f || f.hp <= 0) continue; const k = on(f);
      if (W === 'sand' && !f.types.some(t => ['rock', 'ground', 'steel'].includes(t)) && !['sandveil', 'sandrush', 'sandforce', 'overcoat', 'magicguard'].includes(k) && !f.semi) { await hurt(f, f.max / 16, 'sofreu com a tempestade de areia!'); if (f.hp <= 0) continue; }
      if (W === 'rain' && (k === 'raindish' || k === 'dryskin') && f.hp < f.max) { pop(f); await heal(f, f.max / (k === 'dryskin' ? 8 : 16), 'recuperou PS na chuva'); }
      else if (W === 'snow' && k === 'icebody' && f.hp < f.max) { pop(f); await heal(f, f.max / 16, 'recuperou PS na neve'); }
      else if (W === 'sun' && (k === 'solarpower' || k === 'dryskin')) { pop(f); await hurt(f, f.max / 8, 'se machucou com o sol!'); }
      if (f.hp > 0 && f.status && (k === 'hydration' && W === 'rain' || k === 'shedskin' && roll(1 / 3))) { f.status = null; f.toxN = 0; await tell(f, `${f.name} se curou!`); }
    }
    if (F.t) {
      if (F.t === 'grassy') for (const f of l) if (f && f.hp > 0 && f.hp < f.max && ground(f, on(f)) && !f.semi) await heal(f, f.max / 16, 'recuperou PS no Campo Gramado');
      if (--F.tn <= 0) { const t = F.t; F.t = null; drawField(); await note(TX[t][3]); } else drawField();
    }
    for (const f of l) {
      if (!f || f.hp <= 0) continue; const k = on(f), d = foeOf(f);
      if (k === 'speedboost' && !f.fresh) { if (((f.stg || {}).spe || 0) < 6) { pop(f); await stats(f, [[6, 1]]); } }
      else if (k === 'moody') { const u = 2 + Math.floor(Math.random() * 5); let n = 2 + Math.floor(Math.random() * 5); if (n === u) n = u === 6 ? 2 : u + 1; pop(f); await stats(f, [[u, 2], [n, -1]]); }
      else if (k === 'baddreams' && both && d.hp > 0 && (d.status === 'slp' || is(d, 'comatose')) && !safe(d)) { pop(f); await hurt(d, d.max / 8, 'está tendo pesadelos!'); }
      else if (k === 'slowstart' && (f.slow = (f.slow || 0) + 1) === 5) await tell(f, `${f.name} pegou o ritmo!`);
      if (f.dis && --f.dis.n <= 0) f.dis = null; f.fresh = false; await shape(f);
    }
  }
  // golpes que ele pode escolher agora (Gorilla Tactics, Cursed Body, itens da Escolha e Colete Tático)
  const shut = (f, m) => !!(f.lock && m.id !== f.lock || f.dis && m.id === f.dis.id || f.it === 'assault-vest' && m.c === 'status');
  const can = (f, m) => !m || f.dmax || !shut(f, m) || !f.moves.some(x => !shut(f, x));

  return { load, info, of, key, name, text, has, calc, acc, speed, prio, act, second, noStatus, corrodes, prankBlock, seesAll, duelField, duelAtk, F, SETW, SETT, WX, TX,
    on, is, safe, pop, tell, reset, leave, clear, out, enter, arrive, stages, afterStages, blocked, guard, guarded, before, after, ko, turnEnd, can, drawField, get data(){ return D; } };
})();
