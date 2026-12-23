// ---------- v76 (2026-12-21): Meu Time (#time). Pedido do Gabriel: a batalha entre amigos é o jogo principal, e o
// time registrado ficava escondido em Batalha › Amigos. Esta tela junta tudo o que importa para cuidar do time:
// os 5 Pokémon com IVs, golpes e evolução, os pontos e o placar, o que dá para melhorar agora e os últimos duelos.
// O menu principal ganhou o botão MEU TIME (com os 5 Pokémon) logo abaixo de JOGAR, e o perfil mostra o time no topo.
// Sem migração: lê pokehub_teams, pokehub_duel_log e o PC, que já existem.
const Team = (() => {
  const T = { log: [], busy: false, side: 'atk', guard: [] };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const one = x => Array.isArray(x) ? x[0] : x;
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const tot = sid => (S.byId.get(sid) || [0, 0, 0, 0, [0]])[4].reduce((a, b) => a + b, 0);
  const power = c => Math.round(tot(c.species) + IV.sum(IV.ofCatch(c.id)) / 2);
  const box = () => $('#mtbody');
  const full = t => !!(t && t.catches && t.catches.length === 5);
  const rec = (w, l) => `${w || 0}V ${l || 0}D`;

  // os 5 do time, na ordem registrada, com os dados do PC (null = solto do PC). v87: na metade DEFESA, os 5 que defendem
  const def = () => T.side === 'def' && Defense.ready() && full(Duel.team);
  function members(){
    const t = Duel.team; if (!t || !t.catches) return [];
    const byId = new Map(Safari.catches.map(c => [c.id, c]));
    const l = (def() && Defense.own() ? t.def_catches : t.catches).map(id => byId.get(id) || null);
    while (l.length < 5) l.push(null);   // v97: o banco tira da lista quem saiu do PC, então a vaga tem de voltar aqui para o aviso aparecer (v101: também quando saíram os 5)
    return l;
  }
  async function load(){
    if (!Safari.loaded) await Safari.load();
    await Promise.all([Duel.loadTeam(), Held.load(), Evo.load().catch(() => {})]);
    if (!online()) return;
    const me = Rank.me.id;
    // v99: com o time incompleto, o banco preenche as vagas da defesa com Pokémon do PC. T.guard = quem entrou no lugar
    T.guard = [];
    if (Duel.team && !full(Duel.team) && !Defense.own()) { TMV.clear(); const l = await teamMoves(me, true), mine = new Set(Duel.team.catches || []); if (l.length === 5) T.guard = l.filter(x => !mine.has(x.id)).map(x => x.id); }
    try { T.log = await Rank.api(`pokehub_duel_log?select=challenger,challenger_nick,defender,defender_nick,won,result,coins,ended_at&or=(challenger.eq.${me},defender.eq.${me})&order=ended_at.desc&limit=5`) || []; }
    catch (e) { T.log = []; }
  }

  function guardTxt(){
    if (Defense.own()) return 'Os amigos continuam podendo te desafiar, e o seu time de defesa segue lutando.';
    const l = T.guard.map(id => Safari.catches.find(c => c.id === id)).filter(Boolean).map(c => Safari.label(c));
    if (!l.length) return 'Sem 5 Pokémon no PC, ninguém consegue te desafiar.';
    return `Os amigos continuam podendo te desafiar: ${l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]} defendem` : `${l[0]} defende`} no lugar, por ${l.length > 1 ? 'serem os' : 'ser o'} de nível mais alto do seu PC.`;
  }

  // ----- o que dá para melhorar agora (os avisos mais úteis primeiro)
  function todo(list){
    const out = [];
    const gone = list.filter(c => !c).length;
    if (gone && gone < 5) out.push({ k: 'warn', t: `${gone === 1 ? '1 Pokémon do time saiu' : `${gone} Pokémon do time saíram`} do PC. ${guardTxt()} Para desafiar os amigos, complete o time.`, go: 'build', b: 'Completar o time' });   // os 5 fora: o aviso fica no topo da tela
    list.filter(Boolean).filter(c => Evo.ready(c)).forEach(c => out.push({ k: 'evo', t: `${Safari.label(c)} pode evoluir. Evoluído, ele fica mais forte no duelo.`, go: 'pc:' + c.id + ':evolve', b: 'Evoluir' }));
    list.filter(Boolean).filter(c => IV.grade(IV.ofCatch(c.id)).s === 0).forEach(c => out.push({ k: 'iv', t: `${Safari.label(c)} tem IVs Comuns. Um da mesma espécie com mais estrelas luta melhor.`, go: 'pciv', b: 'Procurar no PC' }));
    const bare = list.filter(c => c && !Held.of(c.id));
    if (bare.length) out.push({ k: 'item', t: bare.length === 1 ? `${Safari.label(bare[0])} não segura nenhum item.` : `${bare.length} Pokémon do time não seguram nenhum item. Cada um pode levar um para a batalha.`, go: 'held:' + bare[0].id, b: 'Escolher item' });
    const taught = list.filter(c => c && c.moves && c.moves.some(Boolean)).length;
    if (list.filter(Boolean).length && taught < 2) out.push({ k: 'mt', t: 'Ensine golpes fortes com MTs e MOs. Eles valem no duelo e na Torre.', go: 'market', b: 'Ver MTs no Market' });
    out.push({ k: 'coin', t: 'Precisa de PokéMoedas para MTs, pedras e Doce Raro? Minijogos, missões e duelos vencidos pagam.', go: 'missoes', b: 'Ver missões' });
    return out;
  }
  const ICO = { warn: '!', evo: '↑', iv: '★', mt: 'MT', item: '◆', coin: '₱' };

  async function card(c, i){
    if (!c) return `<div class="mt-mon gone"><span class="mt-n">${i + 1}</span><div class="mt-tx"><b>Vaga vazia</b><small>Esse Pokémon saiu do PC.</small></div></div>`;
    const r = S.byId.get(c.species) || [c.species, nm(c.species), 0, []], iv = IV.ofCatch(c.id), g = IV.grade(iv);
    let mv = []; await Hab.load(); const ab = Hab.info(c.species);
    try { mv = applyMoves(await baseMoves(c.species), c.moves).map((m, k) => ({ m: S.dict.moves[m], taught: !!(c.moves && c.moves[k] === m) })).filter(x => x.m); } catch (e) {}
    return `<div class="mt-mon${c.shiny ? ' sh' : ''}"><span class="mt-n">${i + 1}</span>
      <img class="mt-spr" src="${catchSprite(c)}" alt="">
      <div class="mt-tx"><b>${esc(Safari.label(c))}${c.shiny ? ' <i class="star">★</i>' : ''}</b>
        <div class="mt-tags">${r[3].map(typeTag).join('')}</div>
        <small>${IV.badge(iv)} ${esc(g.n)} · ${IV.sum(iv)} de 186 · Força ${power(c)}${c.level != null ? ` · Nv. ${c.level} no PC` : ''}</small>
        ${ab ? `<small class="ha-mt"><b>${esc(ab.n)}</b>: ${esc(ab.d)}</small>` : ''}
        ${Held.slot(c.id)}
        <div class="mt-mv">${mv.map(x => `<span class="mt-mvi${x.taught ? ' t' : ''}" style="--mt:${tcol(x.m.t || 'normal')}" title="${x.taught ? 'Ensinado com MT/MO' : 'Golpe natural'}">${esc(x.m.n)}</span>`).join('')}</div></div>
      <div class="mt-act"><button class="btn" data-mt="pc:${c.id}">Ver no PC</button><button class="btn" data-mt="pc:${c.id}:moves">Golpes</button>${Evo.ready(c) ? `<button class="btn primary" data-mt="pc:${c.id}:evolve">Evoluir</button>` : ''}</div></div>`;
  }

  // v87: as duas metades da tela, ATAQUE e DEFESA
  const SVG = { atk: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#1a1a1a" d="M11 0h5v5h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h1v1h-1v1H9v-1H8v-1H6v1H5v1H4v1H3v1H0v-3h1v-1h1v-1h1v-1h1V8H3V7H2V6h1V5h1v1h1v1h1V6h1V5h1V4h1V3h1V2h1z"/><path fill="#e9eefc" d="M12 1h3v3h-1v1h-1v1h-1v1h-1v1h-1v1H8V8H7V7h1V6h1V5h1V4h1V3h1z"/><path fill="#c98a2b" d="M4 6h1v1h1v1h1v1h1v1h1v1h1v1H9v-1H8v-1H6v1H5v1H4v1H3v1H1v-1h1v-1h1v-1h1v-1h1V8H4V7H3V6z"/></svg>',
    def: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#1a1a1a" d="M1 1h14v8h-1v2h-1v2h-2v1h-1v1H6v-1H5v-1H3v-2H2V9H1z"/><path fill="#4f7bff" d="M2 2h6v12H6v-1H5v-1H4v-2H3V8H2z"/><path fill="#2c4fb0" d="M8 2h6v6h-1v2h-1v2h-1v1h-1v1H8z"/><path fill="#ffd34d" d="M7 4h2v3h3v2H9v3H7V9H4V7h3z"/></svg>' };
  function tabs(t){
    if (!full(t) || !Defense.ready()) return '';
    const own = Defense.own(), mini = (sp, sh) => `<span class="df-mini">${sp.map((s, i) => `<img src="${(sh[i] && S.shiny[s]) || S.front[s] || ''}" alt="${esc(nm(s))}">`).join('')}</span>`;
    const tab = (k, n, s, m) => `<button type="button" role="tab" class="df-tab" data-mt="side:${k}" aria-selected="${T.side === k}">${SVG[k]}<b>${n}</b><small>${s}</small>${m}</button>`;
    return `<div class="df-tabs" role="tablist" aria-label="Seus dois times">${tab('atk', 'ATAQUE', 'Você joga com ele', mini(t.species, t.shiny))}${tab('def', 'DEFESA', own ? 'A CPU joga por você' : 'Igual ao ataque', own ? mini(t.def_species, t.def_shiny) : mini(t.species, t.shiny))}</div>`;
  }
  function defHead(t){
    const own = Defense.own(), n = t.def_catches.length;
    return `<p class="df-lead${n && !own ? ' warn' : ''}">${own ? 'Quando um amigo desafia você, ele enfrenta estes 5, controlados pela CPU. O seu time de ataque não muda.' : n ? `A defesa ficou com ${n} de 5 Pokémon porque um deles saiu do PC. Enquanto isso, o time de ataque defende no lugar.` : 'Hoje o seu time de ataque também defende. Monte um time só para a defesa: quem joga com ele é a CPU, que não troca de Pokémon, então vale escolher os que se viram sozinhos.'}</p>
      <div class="df-btns"><button class="btn${own ? '' : ' primary'}" type="button" data-df="build">${own ? 'Trocar Pokémon da defesa' : n ? 'Arrumar a defesa' : 'Montar time de defesa'}</button><button class="btn" type="button" data-df="test">Testar contra o meu ataque</button>${n ? '<button class="btn" type="button" data-df="clear">Voltar a usar o time de ataque</button>' : ''}</div>
      <div class="df-panel" id="dfpanel"></div>`;
  }

  async function draw(){
    const b = box(); if (!b) return;
    if (!online()) { b.innerHTML = '<div class="rnote">O time de batalha fica no servidor. Entre com o seu perfil para ver e cuidar do seu time.</div>'; return; }
    const t = Duel.team, list = members();
    if (!t || !t.catches) {
      b.innerHTML = `<section class="mt-hero"><div class="mt-htx"><small>O JOGO PRINCIPAL</small><h2>Monte o seu time de batalha</h2>
        <p>Escolha 5 Pokémon do seu PC. Com eles você desafia os times dos amigos, e os amigos desafiam o seu. Tudo no POKE HUB (capturas, minijogos, moedas, MTs, IVs) serve para deixar esse time mais forte.</p>
        <div class="mt-btns"><button class="btn primary" data-mt="build">Montar meu time</button><button class="btn gt-open" data-mt="guia">Escolher para mim</button></div></div></section>`;
      return;
    }
    const cards = await Promise.all(list.map(card));
    const ok = list.filter(Boolean), avg = ok.length ? Math.round(ok.reduce((a, c) => a + IV.sum(IV.ofCatch(c.id)), 0) / ok.length) : 0, gAvg = IV.grade([avg, 0, 0, 0, 0, 0]);
    const pow = ok.reduce((a, c) => a + power(c), 0);
    const me = Rank.me.id;
    const logRow = d => { const mine = d.challenger === me, win = mine ? d.won : !d.won;
      return `<li class="${win ? 'w' : 'l'}"><b>${win ? 'VITÓRIA' : 'DERROTA'}</b><span>${mine ? `Você desafiou ${esc(d.defender_nick)}` : `${esc(d.challenger_nick)} desafiou o seu time`}${mine && d.coins ? ` · +${d.coins} moedas` : ''}</span><small>${new Date(d.ended_at).toLocaleDateString('pt-BR')}</small></li>`; };
    b.innerHTML = `<section class="mt-hero"><div class="mt-htx"><small>O JOGO PRINCIPAL</small><h2>${ok.length ? 'Meu time de batalha' : 'O seu time saiu do PC'}</h2>
        <p>${!ok.length ? `Os 5 Pokémon do time não estão mais no seu PC. ${guardTxt()} Para desafiar os amigos, monte outro time.` : `${Defense.ready() ? 'Com o time de ataque você desafia os amigos, sobe a Torre e joga a história. O time de defesa protege os seus pontos quando eles desafiam você.' : 'É com este time que você duela contra os amigos e defende os seus pontos quando eles te desafiam.'} Todos lutam no nível 50, com os IVs e os golpes que aparecem aqui.`}</p></div>
        <div class="mt-score"><div><b class="num">${Number(t.rating ?? 1000).toLocaleString('pt-BR')}</b><small>pontos</small></div><div><b class="num">${rec(t.atk_wins, t.atk_losses)}</b><small>atacando</small></div><div><b class="num">${rec(t.def_wins, t.def_losses)}</b><small>defendendo</small></div>
          <div><b class="num ${ok.length ? gAvg.c : ''}">${ok.length ? gAvg.n : '–'}</b><small>${def() && Defense.own() ? 'IVs da defesa' : 'IVs do time'}</small></div><div><b class="num">${pow}</b><small>${def() && Defense.own() ? 'força da defesa' : 'força total'}</small></div></div>
        <div class="mt-btns">${ok.length ? `<button class="btn primary mt-duel" data-mt="duel">Desafiar amigos</button><button class="btn" data-mt="build">${full(t) && Defense.ready() ? 'Trocar Pokémon do ataque' : 'Trocar Pokémon do time'}</button>` : '<button class="btn primary mt-duel" data-mt="build">Montar outro time</button>'}<button class="btn gt-open" data-mt="guia">Guia: montar o melhor time</button></div></section>
      ${tabs(t)}
      ${def() ? `<section class="mt-sec" id="mtdef">${defHead(t)}</section>` : '<div id="mtcp"></div><div id="mtsn"></div>'}
      <section class="mt-sec"><h3>${def() ? Defense.own() ? 'OS 5 DA DEFESA' : 'QUEM DEFENDE HOJE: O TIME DE ATAQUE' : full(t) && Defense.ready() ? 'OS 5 DO ATAQUE' : 'OS 5 DO TIME'}</h3><div class="mt-list">${cards.join('')}</div></section>
      <section class="mt-sec"><h3>COMO DEIXAR ${def() ? 'A DEFESA' : 'O TIME'} MAIS FORTE</h3><ul class="mt-todo">${todo(list).map(x => `<li class="mt-t-${x.k}"><span class="mt-ico" aria-hidden="true">${ICO[x.k]}</span><span>${esc(x.t)}</span><button class="btn" data-mt="${x.go}">${esc(x.b)}</button></li>`).join('')}</ul></section>
      <section class="mt-sec"><h3>ÚLTIMOS DUELOS</h3><button type="button" class="btn hd-all" data-hd="open">Histórico e replays</button>${T.log.length ? `<ul class="mt-log">${T.log.map(logRow).join('')}</ul>` : '<p class="mt-none">Nenhum duelo ainda. Desafie um amigo!</p>'}</section>`;
    if (def()) Defense.panel('#dfpanel'); else { Cup.strip('#mtcp'); Season.strip('#mtsn'); }
  }

  // #defesa abre direto na metade DEFESA; #time, na do ataque
  async function enter(){
    T.side = location.hash === '#defesa' ? 'def' : 'atk';
    const b = box(); if (b) b.innerHTML = '<div class="rnote">Abrindo o seu time...</div>';
    try { await load(); } catch (e) { console.warn('time', e.message); }
    await draw(); hubPaint();
    if (def()) { const tb = $('.df-tabs'); if (tb) tb.scrollIntoView({ block: 'start' }); }
  }
  function leave(){}

  // ----- atalhos dos botões
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-mt]'); if (!a || !a.closest('#mtview')) return;
    const go = a.dataset.mt; Music.blip(880, .05);
    if (go === 'duel') location.hash = 'amigos';
    else if (go === 'build') { Duel.wantBuild(); location.hash = 'amigos'; }
    else if (go === 'guia') location.hash = 'guia-time';
    else if (go === 'market') location.hash = 'market';
    else if (go === 'missoes') location.hash = 'missoes';
    else if (go === 'pciv') { PC.select(null, null, { sort: 'iv' }); location.hash = 'pc'; }
    else if (go.startsWith('side:')) { T.side = go.slice(5); history.replaceState(null, '', T.side === 'def' ? '#defesa' : '#time'); draw().then(() => { const x = $(`.df-tab[data-mt="${go}"]`); if (x) x.focus({ preventScroll: true }); }); }
    else if (go.startsWith('held:')) Held.open(go.slice(5));
    else if (go.startsWith('pc:')) { const [, id, act] = go.split(':'); PC.select(+id, act || null); location.hash = 'pc'; }
  });

  document.addEventListener('pokehub-held', () => { if (!$('#mtview').hidden) draw(); });

  // ----- menu principal: botão MEU TIME com os 5 Pokémon
  function hubPaint(){
    const el = $('#hbteam'); if (!el) return;
    const t = Duel.team, row = $('#hbteamrow'), sub = $('#hbteamsub');
    if (!t || !t.species) { row.innerHTML = ''; sub.textContent = online() ? 'Monte o seu time para duelar' : 'Duelos contra amigos'; return; }
    row.innerHTML = t.species.map((s, i) => `<img src="${(t.shiny && t.shiny[i] && S.shiny[s]) || S.front[s] || ''}" alt="" loading="lazy">`).join('');
    sub.textContent = full(t) ? `${Number(t.rating ?? 1000).toLocaleString('pt-BR')} pontos · ${rec(t.atk_wins, t.atk_losses)}` : 'Time incompleto: toque para arrumar';
  }
  async function hubRefresh(){ if (!online()) { hubPaint(); return; } try { await Duel.loadTeam(); } catch (e) {} hubPaint(); }
  Rank.onProfile(() => setTimeout(hubRefresh, 800));
  if (Rank.me) setTimeout(hubRefresh, 1500);

  // ----- perfil: os 5 no topo
  function profileHtml(){
    const t = Duel.team;
    const row = t && t.species && t.species.length ? t.species.map((s, i) => `<img src="${(t.shiny && t.shiny[i] && S.shiny[s]) || S.front[s] || ''}" alt="${esc(nm(s))}" title="${esc(nm(s))}">`).join('') : '<span class="mt-pnone">Nenhum time registrado ainda.</span>';
    return `<div class="mt-prow"><div class="mt-pmons">${row}</div><button class="btn primary" type="button" data-pp-team>${t && t.species && t.species.length ? 'Cuidar do time' : 'Montar time'}</button></div>`;
  }
  return { enter, leave, redraw: draw, hubPaint, hubRefresh, profileHtml };
})();
