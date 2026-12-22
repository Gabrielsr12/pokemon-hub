// ---------- v76 (2026-12-21): Meu Time (#time). Pedido do Gabriel: a batalha entre amigos é o jogo principal, e o
// time registrado ficava escondido em Batalha › Amigos. Esta tela junta tudo o que importa para cuidar do time:
// os 5 Pokémon com IVs, golpes e evolução, os pontos e o placar, o que dá para melhorar agora e os últimos duelos.
// O menu principal ganhou o botão MEU TIME (com os 5 Pokémon) logo abaixo de JOGAR, e o perfil mostra o time no topo.
// Sem migração: lê pokehub_teams, pokehub_duel_log e o PC, que já existem.
const Team = (() => {
  const T = { log: [], busy: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const one = x => Array.isArray(x) ? x[0] : x;
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const tot = sid => (S.byId.get(sid) || [0, 0, 0, 0, [0]])[4].reduce((a, b) => a + b, 0);
  const power = c => Math.round(tot(c.species) + IV.sum(IV.ofCatch(c.id)) / 2);
  const box = () => $('#mtbody');
  const full = t => !!(t && t.catches && t.catches.length === 5);
  const rec = (w, l) => `${w || 0}V ${l || 0}D`;

  // os 5 do time, na ordem registrada, com os dados do PC (null = solto do PC)
  function members(){
    const t = Duel.team; if (!t || !t.catches) return [];
    const byId = new Map(Safari.catches.map(c => [c.id, c]));
    return t.catches.map(id => byId.get(id) || null);
  }
  async function load(){
    if (!Safari.loaded) await Safari.load();
    await Promise.all([Duel.loadTeam(), Held.load(), Evo.load().catch(() => {})]);
    if (!online()) return;
    const me = Rank.me.id;
    try { T.log = await Rank.api(`pokehub_duel_log?select=challenger,challenger_nick,defender,defender_nick,won,result,coins,ended_at&or=(challenger.eq.${me},defender.eq.${me})&order=ended_at.desc&limit=5`) || []; }
    catch (e) { T.log = []; }
  }

  // ----- o que dá para melhorar agora (os avisos mais úteis primeiro)
  function todo(list){
    const out = [];
    const gone = list.filter(c => !c).length;
    if (gone) out.push({ k: 'warn', t: `${gone} Pokémon do time saiu do PC. O time está incompleto e ninguém consegue te desafiar.`, go: 'build', b: 'Completar o time' });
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

  async function draw(){
    const b = box(); if (!b) return;
    if (!online()) { b.innerHTML = '<div class="rnote">O time de batalha fica no servidor. Entre com o seu perfil para ver e cuidar do seu time.</div>'; return; }
    const t = Duel.team, list = members();
    if (!t || !t.catches || !t.catches.length) {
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
    b.innerHTML = `<section class="mt-hero"><div class="mt-htx"><small>O JOGO PRINCIPAL</small><h2>Meu time de batalha</h2>
        <p>É com este time que você duela contra os amigos e defende os seus pontos quando eles te desafiam. Todos lutam no nível 50, com os IVs e os golpes que aparecem aqui.</p></div>
        <div class="mt-score"><div><b class="num">${Number(t.rating ?? 1000).toLocaleString('pt-BR')}</b><small>pontos</small></div><div><b class="num">${rec(t.atk_wins, t.atk_losses)}</b><small>atacando</small></div><div><b class="num">${rec(t.def_wins, t.def_losses)}</b><small>defendendo</small></div>
          <div><b class="num ${gAvg.c}">${gAvg.n}</b><small>IVs do time</small></div><div><b class="num">${pow}</b><small>força total</small></div></div>
        <div class="mt-btns"><button class="btn primary mt-duel" data-mt="duel">Desafiar amigos</button><button class="btn" data-mt="build">Trocar Pokémon do time</button><button class="btn gt-open" data-mt="guia">Guia: montar o melhor time</button></div></section>
      <div id="mtcp"></div>
      <div id="mtsn"></div>
      <section class="mt-sec"><h3>OS 5 DO TIME</h3><div class="mt-list">${cards.join('')}</div></section>
      <section class="mt-sec"><h3>COMO DEIXAR O TIME MAIS FORTE</h3><ul class="mt-todo">${todo(list).map(x => `<li class="mt-t-${x.k}"><span class="mt-ico" aria-hidden="true">${ICO[x.k]}</span><span>${esc(x.t)}</span><button class="btn" data-mt="${x.go}">${esc(x.b)}</button></li>`).join('')}</ul></section>
      <section class="mt-sec"><h3>ÚLTIMOS DUELOS</h3><button type="button" class="btn hd-all" data-hd="open">Histórico e replays</button>${T.log.length ? `<ul class="mt-log">${T.log.map(logRow).join('')}</ul>` : '<p class="mt-none">Nenhum duelo ainda. Desafie um amigo!</p>'}</section>`;
    Cup.strip('#mtcp'); Season.strip('#mtsn');
  }

  async function enter(){
    const b = box(); if (b) b.innerHTML = '<div class="rnote">Abrindo o seu time...</div>';
    try { await load(); } catch (e) { console.warn('time', e.message); }
    await draw(); hubPaint();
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
    else if (go.startsWith('held:')) Held.open(go.slice(5));
    else if (go.startsWith('pc:')) { const [, id, act] = go.split(':'); PC.select(+id, act || null); location.hash = 'pc'; }
  });

  document.addEventListener('pokehub-held', () => { if (!$('#mtview').hidden) draw(); });

  // ----- menu principal: botão MEU TIME com os 5 Pokémon
  function hubPaint(){
    const el = $('#hbteam'); if (!el) return;
    const t = Duel.team, row = $('#hbteamrow'), sub = $('#hbteamsub');
    if (!t || !t.species || !t.species.length) { row.innerHTML = ''; sub.textContent = online() ? 'Monte o seu time para duelar' : 'Duelos contra amigos'; return; }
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
  return { enter, leave, hubPaint, hubRefresh, profileHtml };
})();
