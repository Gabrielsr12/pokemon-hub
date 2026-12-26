// ---------- v74 (2026-12-21): golpes como nos jogos (pedido do Gabriel). Dados de efeito de cada golpe em data/golpes.json
// (tirados das tabelas da PokéAPI: estado, chance, vários golpes, dreno, recuo, cura, crítico, mudança de atributo, alvo).
// Aqui ficam as regras de estados, atributos, golpes de 2 turnos, recarga e textos em português. O motor fica em batalha.js.
const Golpe = (() => {
  let META = null, P = null;
  const load = () => P || (P = lazy('data/golpes.json').then(d => { META = (d && d.m) || {}; return META; }).catch(() => { META = {}; P = null; return META; }));
  const EMPTY = { cat: 0, ail: 0, ailC: 0, flinch: 0, minH: 0, maxH: 0, minT: 0, maxT: 0, drain: 0, heal: 0, crit: 0, statC: 0, target: 10, stats: [] };
  function info(m){   // v81: golpes.json também tem fl = marcas dos golpes (contato, soco, mordida, som...) para as habilidades
    const r = META && m && META[m.id];
    if (!r) return EMPTY;
    const [cat, ail, ailC, flinch, minH, maxH, minT, maxT, drain, heal, crit, statC, target, stats] = r;
    return { cat, ail, ailC, flinch, minH, maxH, minT, maxT, drain, heal, crit, statC, target, stats };
  }

  // ----- golpes especiais (pelo número do golpe)
  // 2 turnos, some do campo no 1º: o adversário erra, menos os golpes que alcançam
  const SEMI = { 91: 'dig', 19: 'fly', 340: 'fly', 291: 'dive', 467: 'ghost', 566: 'ghost' };
  const REACH = { dig: [89, 222, 90], fly: [87, 542, 16, 239, 327, 479], dive: [57, 250], ghost: [] };
  // 2 turnos, carrega no 1º (fica no campo)
  const CHARGE = { 76: 'absorveu a luz do sol!', 669: 'absorveu a luz do sol!', 13: 'fez um redemoinho de vento!', 130: 'abaixou a cabeça!', 143: 'ficou envolto numa luz forte!',
    553: 'ficou coberto de gelo elétrico!', 554: 'ficou coberto de ar gelado!', 800: 'ficou cheio de energia do espaço!' };
  const CHARGE_UP = { 130: [3, 1], 800: [4, 1] };   // sobe Defesa / At. Esp. ao carregar
  const SEMI_MSG = { dig: 'se enterrou no chão!', fly: 'voou bem alto!', dive: 'mergulhou fundo!', ghost: 'sumiu de vista!' };
  const SEMI_WHERE = { dig: 'está debaixo da terra', fly: 'está no céu', dive: 'está debaixo da água', ghost: 'sumiu' };
  const RECHARGE = new Set([63, 416, 307, 308, 338, 439, 459, 711, 795]);
  const FIXED = { 162: 'half', 101: 'level', 69: 'level', 82: 40, 49: 20 };
  const SELFKO = new Set([120, 153]);
  const PROTECT = new Set([182, 197]);
  const REST = 156, TOXIC = 92;
  const POWDER = new Set([77, 78, 79, 147, 476]);
  // golpes de estado que a gente sabe fazer (o resto não entra na mão)
  const usable = m => { if (!m || m.c !== 'status') return true; const i = info(m); return PROTECT.has(m.id) || m.id === REST || [1, 2, 3, 5].includes(i.cat) && (i.cat !== 1 || [1, 2, 3, 4, 5, 6, 8, 18].includes(i.ail)); };

  // ----- estados
  const ST = {
    par: { n: 'paralisado', tag: 'PAR', c: '#e8c33a', got: 'ficou paralisado! Talvez não consiga se mover.' },
    slp: { n: 'dormindo', tag: 'SONO', c: '#8e9bb0', got: 'caiu no sono!' },
    psn: { n: 'envenenado', tag: 'VEN', c: '#a64fd1', got: 'foi envenenado!' },
    tox: { n: 'muito envenenado', tag: 'TOX', c: '#7a2fa6', got: 'foi muito envenenado!' },
    brn: { n: 'queimado', tag: 'QUEI', c: '#ef6a2a', got: 'foi queimado!' },
    frz: { n: 'congelado', tag: 'GELO', c: '#6fd3f0', got: 'foi congelado!' } };
  const AIL = { 1: 'par', 2: 'slp', 3: 'frz', 4: 'brn', 5: 'psn' };
  // tipos que não pegam o estado
  function immune(st, d, m){
    const t = d.types || [];
    if (st === 'par') return t.includes('electric') || (m && m.c === 'status' && m.t === 'electric' && t.includes('ground'));
    if (st === 'brn') return t.includes('fire');
    if (st === 'frz') return t.includes('ice');
    if (st === 'psn' || st === 'tox') return t.includes('poison') || t.includes('steel');
    return false;
  }
  const powderBlocked = (m, d) => POWDER.has(m.id) && (d.types || []).includes('grass');

  // ----- atributos (estágios de -6 a +6)
  const SN = { 2: 'Ataque', 3: 'Defesa', 4: 'At. Esp.', 5: 'Def. Esp.', 6: 'Velocidade', 7: 'Precisão', 8: 'Evasão' };
  const SK = { 2: 'atk', 3: 'def', 4: 'spa', 5: 'spd', 6: 'spe', 7: 'acc', 8: 'eva' };
  const SHORT = { atk: 'Atq', def: 'Def', spa: 'AtE', spd: 'DfE', spe: 'Vel', acc: 'Prec', eva: 'Eva' };
  const stages = () => ({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 });
  const mult = n => n >= 0 ? (2 + n) / 2 : 2 / (2 - n);
  const multAcc = n => n >= 0 ? (3 + n) / 3 : 3 / (3 - n);
  function change(f, statId, n){
    f.stg = f.stg || stages();
    const k = SK[statId]; if (!k) return null;
    const old = f.stg[k], nv = Math.max(-6, Math.min(6, old + n));
    f.stg[k] = nv;
    const name = SN[statId];
    if (nv === old) return `${name} de ${f.name} não pode ${n > 0 ? 'subir' : 'cair'} mais!`;
    const d = nv - old, how = Math.abs(d) >= 3 ? 'drasticamente' : Math.abs(d) === 2 ? 'muito' : '';
    return `${name} de ${f.name} ${d > 0 ? 'subiu' : 'caiu'}${how ? ' ' + how : ''}!`;
  }
  // atributo de batalha (com estágio, queimadura e paralisia)
  function stat(f, i){
    const base = f.st[i], s = f.stg || stages();
    const k = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'][i];
    let v = base * (k === 'hp' ? 1 : mult(s[k] || 0));
    if (k === 'spe' && f.status === 'par') v *= .5;
    return Math.max(1, Math.floor(v));
  }
  // limpa o que some ao trocar de Pokémon (o estado principal fica)
  function clearVolatile(f){ if (!f) return; f.stg = stages(); f.conf = 0; f.charging = null; f.semi = null; f.recharge = false; f.flinch = false; f.protect = false; f.protChain = 0; f.trap = 0; f.seed = false; }
  function clearAll(f){ clearVolatile(f); f.status = null; f.sleep = 0; f.toxN = 0; }

  // ----- texto curto do efeito (botão do golpe)
  function desc(m){
    if (!m) return '';
    if (SEMI[m.id]) return `2 turnos: ${({ dig: 'some debaixo da terra', fly: 'voa alto', dive: 'mergulha', ghost: 'some' })[SEMI[m.id]]}`;
    if (CHARGE[m.id]) return '2 turnos: carrega e depois ataca';
    if (RECHARGE.has(m.id)) return 'Depois precisa recarregar';
    if (PROTECT.has(m.id)) return 'Protege neste turno';
    if (m.id === REST) return 'Cura tudo e dorme 2 turnos';
    if (SELFKO.has(m.id)) return 'O usuário desmaia';
    if (FIXED[m.id]) return FIXED[m.id] === 'half' ? 'Tira metade dos PS' : FIXED[m.id] === 'level' ? 'Dano igual ao nível' : `Sempre ${FIXED[m.id]} de dano`;
    const i = info(m), bits = [];
    if (m.id === TOXIC) bits.push('Envenena muito');
    else if (i.ail && (AIL[i.ail] || i.ail === 6 || i.ail === 8 || i.ail === 18)) {
      const w = { 1: 'paralisar', 2: 'adormecer', 3: 'congelar', 4: 'queimar', 5: 'envenenar', 6: 'confundir', 8: 'prender', 18: 'plantar semente' }[i.ail];
      const v = { 1: 'Paralisa', 2: 'Adormece', 3: 'Congela', 4: 'Queima', 5: 'Envenena', 6: 'Confunde', 8: 'Prende por 4 a 5 turnos', 18: 'Semente que suga PS' }[i.ail];
      bits.push(m.c === 'status' || !i.ailC || i.ailC >= 100 ? v : `${i.ailC}% de ${w}`);
    }
    if (i.stats.length) {
      const self = i.target === 7 || i.target === 13 || i.cat === 7;
      const s = i.stats.map(([id, n]) => `${SHORT[SK[id]]} ${n > 0 ? '+' : ''}${n}`).join(' ');
      bits.push(`${self ? '' : 'Alvo: '}${s}${i.statC && i.statC < 100 ? ` (${i.statC}%)` : ''}`);
    }
    if (i.flinch) bits.push(`${i.flinch}% de recuar`);
    if (i.minH) bits.push(i.minH === i.maxH ? `Acerta ${i.minH}x` : `Acerta ${i.minH} a ${i.maxH}x`);
    if (i.drain > 0) bits.push(`Recupera ${i.drain}% do dano`);
    if (i.drain < 0) bits.push(`Recuo de ${-i.drain}%`);
    if (i.heal > 0) bits.push(`Cura ${i.heal}% dos PS`);
    if (i.crit) bits.push('Crítico fácil');
    if (m.pr > 0) bits.push(`Prioridade +${m.pr}`);
    if (m.pr < 0) bits.push(`Prioridade ${m.pr}`);
    return bits.join(' · ');
  }
  return { load, info, usable, desc, immune, powderBlocked, change, stat, mult, multAcc, stages, clearVolatile, clearAll,
    SEMI, REACH, CHARGE, CHARGE_UP, SEMI_MSG, SEMI_WHERE, RECHARGE, FIXED, SELFKO, PROTECT, POWDER, REST, TOXIC, ST, AIL, SN, SK, SHORT,
    get ready(){ return !!META; } };
})();
