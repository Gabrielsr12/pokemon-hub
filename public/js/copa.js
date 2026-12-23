// ---------- v84 (2026-12-22): Copa dos Amigos (#copa), o mata-mata da semana entre os times registrados.
// Inscrição de segunda a quinta; quartas na sexta, semifinal no sábado e final no domingo. A chave, os dias e os prêmios são do
// banco (migração 0057). A luta é a mesma do duelo (B.duel com `cup`), aberta pelo Duel e fechada aqui.
const Cup = (() => {
  const C = { data: null, skew: 0, busy: false, clock: 0, last: null };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const one = x => Array.isArray(x) ? x[0] : x;
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  const ROUND = { 1: 'Quartas de final', 2: 'Semifinal', 3: 'Final' }, DAY = { 1: 'sexta', 2: 'sábado', 3: 'domingo' };
  const IN = { 1: 'nas quartas', 2: 'na semifinal', 3: 'na final' }, YOUR = { 1: 'Suas quartas', 2: 'Sua semifinal', 3: 'Sua final' };
  const mons = r => (r.species || []).map((id, i) => S.front[id] ? `<img src="${(r.shiny || [])[i] && S.shiny[id] ? S.shiny[id] : S.front[id]}" alt="${esc(nm(id))}" title="${esc(nm(id))}" loading="lazy">` : '').join('');
  const CUP = '<svg class="cp-cup" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="1" width="10" height="8" fill="#1a1a1a"/><rect x="1" y="2" width="14" height="5" fill="#1a1a1a"/><rect x="5" y="9" width="6" height="2" fill="#1a1a1a"/><rect x="6" y="10" width="4" height="4" fill="#1a1a1a"/><rect x="3" y="13" width="10" height="3" fill="#1a1a1a"/><rect x="4" y="2" width="8" height="6" fill="#ffd34d"/><rect x="2" y="3" width="1" height="3" fill="#ffd34d"/><rect x="13" y="3" width="1" height="3" fill="#ffd34d"/><rect x="6" y="8" width="4" height="1" fill="#ffd34d"/><rect x="7" y="9" width="2" height="4" fill="#c99a1a"/><rect x="4" y="14" width="8" height="1" fill="#d6312b"/><rect x="5" y="3" width="2" height="4" fill="#fff3b0"/></svg>';

  function put(r){ C.data = r; C.skew = Date.parse(r.now) - Date.now(); badge(); return r; }
  async function load(){
    if (!online()) { C.data = null; badge(); return null; }
    return put(one(await Rank.rpc('pokehub_cup_state', ids())));
  }
  const now = () => Date.now() + C.skew;
  function until(iso){
    const ms = Math.max(0, Date.parse(iso) - now()), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    return d ? `${d} ${d === 1 ? 'dia' : 'dias'} e ${h} h` : h ? `${h} h e ${m} min` : `${m} min`;
  }
  // ----- a situação do jogador na copa da semana
  const mine = m => Rank.me && (m.a.id === Rank.me.id ? 'a' : m.b.id === Rank.me.id ? 'b' : null);
  const sides = m => { const k = mine(m); return { me: m[k], foe: m[k === 'a' ? 'b' : 'a'], side: k }; };
  const isToday = m => !m.winner && now() >= Date.parse(m.opens_at) && now() < Date.parse(m.closes_at);
  function myMatch(){ const l = C.data ? C.data.matches.filter(mine) : []; return l[l.length - 1] || null; }   // a última é a rodada mais nova
  function status(){
    const d = C.data; if (!d) return null;
    if (d.open) return { k: d.joined ? 'dentro' : 'inscricao' };
    const m = myMatch(); if (!m) return { k: d.matches.length ? 'fora' : 'vazia' };
    const s = sides(m), p = s.me.play;
    if (m.winner) return { k: m.winner !== s.side ? 'eliminado' : m.round === 3 ? 'campeao' : 'passou', m, ...s };
    if (now() < Date.parse(m.opens_at)) return { k: 'espera', m, ...s };
    if (now() >= Date.parse(m.closes_at)) return { k: 'apurando', m, ...s };
    if (p && p.ended) return { k: 'aguarda', m, ...s };
    return { k: p && p.starts >= 2 && !playing(m.id) ? 'usada' : 'luta', m, ...s };
  }
  const playing = id => !!(B.duel && B.duel.cup === id && B.started && B.phase !== 'over');
  const canPlay = () => { const s = status(); return !!s && s.k === 'luta'; };
  function badge(){
    const n = C.data ? C.data.pending.length + (canPlay() ? 1 : 0) : 0;
    document.querySelectorAll('.cptag').forEach(t => { t.hidden = !n; t.textContent = n; });
    try { Notice.refresh(); } catch (e) {}
  }

  // ----- tela
  const body = () => $('#cpbody');
  const rw = list => list.map(r => `<span class="cp-rw">${Reward.icon(r)}<em>${esc(Reward.name(r))}</em></span>`).join('');
  const res = p => !p ? '' : !p.ended ? 'Luta aberta' : p.wo ? 'Venceu sem luta' : p.won ? `Venceu: ${p.standing} de pé, ${p.hp}% de vida` : `Perdeu: ${p.kos} ${p.kos === 1 ? 'nocaute' : 'nocautes'}, ${p.dmg}% de dano`;
  function steps(d){
    const small = !d.open && d.matches.length && !d.matches.some(m => m.round === 1);
    const at = d.open ? 0 : d.done ? 4 : [1, 2, 3].find(r => d.matches.some(m => m.round === r && !m.winner)) || 1;
    const l = [['Inscrição', 'segunda a quinta'], ['Quartas', small ? 'chave de 4: não tem' : 'sexta'], ['Semifinal', 'sábado'], ['Final', 'domingo']];
    return `<ol class="cp-steps">${l.map((x, i) => `<li class="${i < at ? 'ok' : i === at && !(i === 0 && !d.open) ? 'on' : ''}${i === 1 && small ? ' no' : ''}"${i === at ? ' aria-current="step"' : ''}><b>${x[0]}</b><small>${x[1]}</small></li>`).join('')}</ol>`;
  }
  function hero(d){
    const s = status(), foe = s.foe ? esc(s.foe.nickname) : '';
    const btn = (k, t, cls = ' primary') => `<button class="btn${cls}" data-cp="${k}" ${C.busy ? 'disabled' : ''}>${t}</button>`;
    let t = '', p = '', b = '';
    if (s.k === 'inscricao') {
      t = 'Inscrições abertas'; p = d.has_team ? `Entre com o seu time de batalha. Dá para trocar o time até a hora de cada luta. Fecha em <b data-cp-t="${d.closes_at}">${until(d.closes_at)}</b>.` : 'Para entrar, registre primeiro um time com 5 Pokémon do seu PC.';
      b = d.has_team ? btn('join', 'Entrar na Copa') : btn('team', 'Montar o meu time');
    } else if (s.k === 'dentro') {
      t = 'Você está na Copa!'; p = `A chave sai na virada de quinta para sexta, em <b data-cp-t="${d.closes_at}">${until(d.closes_at)}</b>. Até lá, deixe o time mais forte.`;
      b = btn('mt', 'Cuidar do meu time') + btn('leave', 'Sair da Copa', '');
    } else if (s.k === 'vazia') { t = 'Sem copa nesta semana'; p = 'Ninguém se inscreveu. A próxima inscrição abre na segunda-feira.'; }
    else if (s.k === 'fora') { t = d.done ? 'A copa da semana terminou' : 'A copa está em andamento'; p = 'Você não se inscreveu nesta. A próxima inscrição abre na segunda-feira.'; }
    else if (s.k === 'luta') {
      const on = playing(s.m.id), again = s.me.play && !on, f = s.foe.play;
      t = `${YOUR[s.m.round]}: contra ${foe}`;
      p = again ? 'A sua luta foi interrompida. Você pode recomeçar uma vez.' : s.foe.cpu ? 'Vença para passar. Você tem uma luta.' : f && f.ended ? `${foe} já lutou contra o seu time. <b>${esc(res(f))}</b>. Faça melhor para passar!` : `Cada um ataca o time do outro uma vez. Passa quem for melhor.`;
      p += ` Termina em <b data-cp-t="${s.m.closes_at}">${until(s.m.closes_at)}</b>.`;
      b = btn('play', on ? 'Continuar a luta' : again ? 'Recomeçar a luta' : 'Lutar agora') + (s.foe.cpu || on ? '' : btn('raiox', 'Raio X', ''));
    }
    else if (s.k === 'aguarda') { t = `Agora é a vez de ${foe}`; p = `Você: <b>${esc(res(s.me.play))}</b>. ${foe} tem até a meia-noite para lutar contra o seu time. Se não lutar, você passa.`; }
    else if (s.k === 'usada') { t = 'A sua luta foi interrompida duas vezes'; p = `Ela não conta mais nesta rodada. ${s.foe.cpu ? 'O resultado sai depois da meia-noite.' : `Você só passa se ${foe} também não lutar.`}`; }
    else if (s.k === 'apurando') { t = 'Apurando os resultados'; p = 'A rodada fecha às 0h15. Volte daqui a pouco.'; }
    else if (s.k === 'espera') { t = `Você está ${IN[s.m.round]}!`; p = `A luta contra ${foe} é ${DAY[s.m.round]}. Abre em <b data-cp-t="${s.m.opens_at}">${until(s.m.opens_at)}</b>.`; b = btn('mt', 'Cuidar do meu time') + (s.foe.cpu ? '' : btn('raiox', 'Raio X', '')); }
    else if (s.k === 'passou') { t = `Você passou! Está ${IN[s.m.round + 1]}`; p = `A luta é ${DAY[s.m.round + 1]}. O rival sai quando a outra luta da chave terminar.`; b = btn('mt', 'Cuidar do meu time'); }
    else if (s.k === 'campeao') { t = 'Você é o campeão da Copa!'; p = `Você venceu ${foe} na final. O seu nome está na galeria de campeões.`; }
    else if (s.k === 'eliminado') { t = s.m.round === 3 ? 'Vice-campeão da Copa!' : `Você parou ${IN[s.m.round]}`; p = `${foe} passou nesta. A próxima inscrição abre na segunda-feira.`; }
    return `<div class="cp-now k-${s.k}">${CUP}<div class="cp-ntx"><b>${t}</b><span>${p}</span></div>${b ? `<div class="cp-btns">${b}</div>` : ''}</div>`;
  }
  function sideHtml(m, k){
    const x = m[k], win = m.winner === k, out = m.winner && !win, me = Rank.me && x.id === Rank.me.id;
    return `<div class="cp-side${win ? ' win' : ''}${out ? ' out' : ''}${me ? ' me' : ''}">${avatarImg(x.avatar) || '<span></span>'}<span class="cp-who"><b>${esc(x.nickname)}${me ? ' (você)' : ''}</b><small>${x.play ? esc(res(x.play)) : x.cpu ? 'Morador da vila' : m.winner ? 'Não lutou' : 'Ainda não lutou'}</small></span>${win ? '<i class="cp-ok" title="Passou">✓</i>' : ''}<span class="cp-mons">${mons(x)}</span></div>`;
  }
  function bracket(d){
    const grps = [...new Set(d.matches.map(m => m.grp))];
    return grps.map(g => {
      const l = d.matches.filter(m => m.grp === g), first = Math.min(...l.map(m => m.round));
      const cur = Math.max(...l.map(m => m.round));   // no celular, a rodada atual vem primeiro e as passadas depois
      let cols = '';
      for (let r = first; r <= 3; r++) {
        const n = 2 ** (3 - r), cards = [];
        for (let i = 1; i <= n; i++) {
          const m = l.find(x => x.round === r && x.slot === i);
          cards.push(m ? `<article class="cp-m${isToday(m) ? ' today' : ''}${mine(m) ? ' mine' : ''}">${sideHtml(m, 'a')}<i class="cp-vs">VS</i>${sideHtml(m, 'b')}</article>`
            : `<article class="cp-m wait"><span>${r === 3 ? 'Vencedores das semifinais' : `Vencedores das quartas ${i * 2 - 1} e ${i * 2}`}</span></article>`);
        }
        cols += `<section class="cp-col" style="--o:${r > cur ? r : -r}"><h4>${ROUND[r]}<small>${DAY[r]}</small></h4><div class="cp-ms">${cards.join('')}</div></section>`;
      }
      return `<div class="cp-br n${4 - first}">${grps.length > 1 ? `<h4 class="cp-g">CHAVE ${g}</h4>` : ''}${cols}</div>`;
    }).join('');
  }
  function draw(msg){
    const b = body(), d = C.data; if (!b || !d) return;
    b.innerHTML = `<section class="cp-hero"><small class="cp-kick">TORNEIO DA SEMANA</small><h2>Copa dos Amigos</h2>${steps(d)}${hero(d)}
      ${d.pending.length ? `<div class="cp-claim"><div><b>Prêmio da Copa pronto</b><span>${d.pending.map(x => esc(x.label) + ': ' + x.rw.map(r => esc(Reward.name(r))).join(' e ')).join('. ')}</span></div><button class="btn primary" data-cp="claim" ${C.busy ? 'disabled' : ''}>Resgatar</button></div>` : ''}
      <div class="cp-msg" role="status">${msg || ''}</div></section>

      ${d.matches.length ? `<section class="cp-sec"><h3>CHAVE DA SEMANA</h3>${bracket(d)}</section>`
        : d.open ? `<section class="cp-sec"><h3>INSCRITOS (${d.entries.length})</h3>${d.entries.length ? `<div class="cp-ent">${d.entries.map(e => `<div class="cp-e${Rank.me && e.id === Rank.me.id ? ' me' : ''}">${avatarImg(e.avatar) || '<span></span>'}<span class="cp-who"><b>${esc(e.nickname)}</b><small>${fmt(e.rating ?? 1000)} de batalha</small></span><span class="cp-mons">${mons(e)}</span></div>`).join('')}</div>` : '<div class="rnote">Ninguém entrou ainda. Seja o primeiro e chame os amigos!</div>'}
          <p class="cp-foot">Se faltar gente, os moradores da vila completam a chave.</p></section>` : ''}

      <section class="cp-sec"><h3>PRÊMIOS</h3><ul class="cp-prz">${d.prizes.map(x => `<li class="p${x.place}"><b>${esc(x.name)}</b>${rw(x.rw)}</li>`).join('')}</ul></section>

      ${d.champions.length ? `<section class="cp-sec"><h3>GALERIA DE CAMPEÕES</h3><ul class="cp-hall">${d.champions.map(c => { const n = (d.titles.find(t => t.id === c.champ.id) || {}).n;
        return `<li>${CUP}${avatarImg(c.champ.avatar) || '<span></span>'}<span class="cp-who"><b>${esc(c.champ.nickname)}${n > 1 ? ` · ${n} títulos` : ''}</b><small>Semana de ${c.week.slice(8, 10)}/${c.week.slice(5, 7)} · venceu ${esc(c.vice.nickname)}</small></span></li>`; }).join('')}</ul></section>` : ''}

      <details class="cp-how"><summary>Como funciona a Copa</summary><ul>
        <li>A inscrição vai de segunda a quinta. As lutas são na sexta, no sábado e no domingo, uma rodada por dia, até a meia-noite de Brasília.</li>
        <li>Com até 4 inscritos, a Copa começa na semifinal de sábado. Com 9 ou mais, são várias chaves, cada uma com o seu campeão.</li>
        <li>Contra um amigo, cada um ataca o time registrado do outro uma vez. Quem vence passa na frente de quem perde.</li>
        <li>Se os dois vencerem, passa quem terminou com mais Pokémon de pé e, depois, com mais vida. Se os dois perderem, quem nocauteou mais.</li>
        <li>Quem não luta no dia perde para quem lutou. Se ninguém lutar, passa quem tinha mais pontos de batalha.</li>
        <li>Contra um morador da vila, basta vencer.</li>
        <li>Se a luta cair no meio, dá para recomeçar uma vez.</li>
        <li>As lutas contra amigos também valem para o Ranking e para a Temporada, como qualquer duelo. Todos ganham prêmio se lutarem pelo menos uma vez.</li></ul></details>`;
  }
  const errHtml = e => `<div class="rnote">${/function|404|PGRST202/i.test(String(e && e.message)) ? 'O servidor ainda não tem a Copa (falta a migração 0057).' : 'Não foi possível abrir a Copa agora. Verifique a conexão e tente de novo.'}</div>`;
  async function enter(){
    const b = body(); if (!b) return;
    if (!online()) { b.innerHTML = '<div class="rnote">A Copa precisa do servidor online. Entre com o seu perfil para participar.</div>'; return; }
    if (C.data) draw(); else b.innerHTML = '<div class="rnote">Carregando a Copa...</div>';
    try { await load(); if (!C.busy) draw(); } catch (e) { console.warn('copa', e.message); if (!C.data) b.innerHTML = errHtml(e); }
    clearInterval(C.clock); C.clock = 0;
    if ($('#cpview').hidden) return;
    let n = 0;
    C.clock = setInterval(() => {
      document.querySelectorAll('[data-cp-t]').forEach(el => { el.textContent = until(el.dataset.cpT); });
      const over = [...document.querySelectorAll('[data-cp-t]')].some(el => Date.parse(el.dataset.cpT) <= now());
      if ((++n % 6 === 0 || over) && !document.hidden && !C.busy) load().then(() => { if (!C.busy && !$('#cpview').hidden && !document.querySelector('.cp-how[open]')) draw(); }).catch(() => {});
    }, 20000);
  }
  function leave(){ clearInterval(C.clock); C.clock = 0; }

  async function act(fn, args, ok, fail){
    if (C.busy) return null; C.busy = true; draw();
    try { const r = put(one(await Rank.rpc(fn, { ...ids(), ...args }))); C.busy = false; draw(ok && ok(r)); return r; }
    catch (e) { C.busy = false; Music.fx('nope'); draw(/fechada/.test(e.message || '') ? 'As inscrições desta semana já fecharam.' : /primeiro/.test(e.message || '') ? 'Registre o seu time primeiro.' : fail); return null; }
  }
  const claim = () => act('pokehub_cup_claim', {}, r => {
    const got = r.got || []; if (!got.length) return 'Esse prêmio já tinha sido resgatado.';
    Music.fx('catch'); Reward.refresh(r.coins);
    const dg = got.filter(g => g.kind === 'diamonds').reduce((t, g) => t + g.qty, 0); if (dg && Gem.v != null) Gem.set(Gem.v + dg);
    const sum = new Map(); got.forEach(g => { const c = sum.get(g.kind) || { ...g, qty: 0 }; c.qty += g.qty || 0; sum.set(g.kind, c); });
    return `Você recebeu ${esc(Reward.gotText([...sum.values()]))}!`;
  }, 'Não foi possível resgatar agora. Tente de novo.');

  // ----- a luta: a tela de batalha abre em #amigos e chama begin()
  function play(){
    const s = status(); if (!s || s.k !== 'luta') { enter(); return; }
    if (playing(s.m.id)) { location.hash = 'amigos'; return; }
    Duel.fromCup(s.m.id);
  }
  async function begin(id){
    let r;
    try { r = one(await Rank.rpc('pokehub_cup_start', { ...ids(), p_match: id })); }
    catch (e) {
      Music.fx('nope'); const m = e.message || '';
      C.last = /primeiro/.test(m) ? 'O seu time está incompleto. Registre os 5 Pokémon para lutar.' : /ja usada/.test(m) ? 'Você já usou a sua luta desta rodada.' : /fora do dia/.test(m) ? 'Esta luta não está aberta agora.' : 'Sem conexão com o servidor. Tente de novo.';
      back(); return null;
    }
    if (r.wo) { put(r.state); C.last = 'O rival não tem 5 Pokémon para defender, então a vitória desta luta é sua. Ele ainda pode montar um time e lutar até a meia-noite.'; back(); return null; }
    return r;
  }
  async function back(){ if (B.duel && B.duel.cup) B.duel = null; location.hash = 'copa'; const m = C.last; C.last = null; if (m) { await new Promise(z => setTimeout(z, 60)); try { await load(); } catch (e) {} draw(m); } }
  // os números que decidem o desempate (v88: também guardados por retomar.js)
  function score(){
    const sum = (l, f) => l.reduce((a, x) => a + f(x), 0), pct = l => Math.round(sum(l, x => Math.max(0, x.hp)) / sum(l, x => x.max) * 100);
    return { p_standing: alive(B.you).length, p_hp: pct(B.you), p_kos: B.cpu.length - alive(B.cpu).length, p_dmg: 100 - pct(B.cpu) };
  }
  function end(won, box){
    const d = B.duel, sc = score(), { p_standing: st, p_hp: hp, p_kos: kos, p_dmg: dmg } = sc, wait = won ? 21000 - (Date.now() - Duel.startAt) : 0;
    const title = won ? `Você venceu ${d.opp ? 'o time de ' : ''}${d.nickname}!` : `${d.opp ? 'O time de ' : ''}${d.nickname} venceu`;
    box.innerHTML = `<div class="final"><h2 style="color:${won ? 'var(--good)' : 'var(--bad)'}">${esc(title)}</h2>
      <span>Copa dos Amigos, ${ROUND[d.round].toLowerCase()}. ${won ? `${st} de pé, com ${hp}% de vida.` : `${kos} ${kos === 1 ? 'nocaute' : 'nocautes'}, com ${dmg}% de dano.`}</span>
      <span id="cpres" role="status">Registrando a luta...</span><span class="eggline" id="begg"></span>
      <div class="fbtns"><button class="btn" id="cpretry" hidden>Tentar registrar de novo</button><button class="btn primary" id="cpback">Voltar à Copa</button></div></div>`;
    const send = async () => {
      const el = $('#cpres'), rt = $('#cpretry'); rt.hidden = true; el.textContent = 'Registrando a luta...';
      let r; try { const p = Rank.rpc('pokehub_cup_end', { ...ids(), p_match: d.cup, p_duel: d.id, p_won: !!won, ...sc }); r = one(await (d.id ? Keep.track(d.id, p) : p)); }
      catch (e) { console.warn('copa', e.message); if (el.isConnected) { el.textContent = 'Sem conexão: a luta ainda não foi registrada.'; rt.hidden = false; } return; }
      const u = r.duel || {}; if (u.gained) Market.credit(u.gained, u.coins);
      if (d.id && !(r.duel || {}).reason) Replay.save(d.id, el);
      put(r.state); if (!el.isConnected) return;
      if (r.reason) { el.textContent = { rapido: 'Vitória rápida demais: esta luta não valeu.', tarde: 'A rodada já tinha fechado: esta luta não contou para a Copa.', sem_partida: 'Esta luta já foi registrada ou não está mais aberta.' }[r.reason] || 'A luta não valeu.'; return; }
      const m = C.data.matches.find(x => x.id === d.cup), s = m && mine(m) ? sides(m) : null, foe = esc(d.nickname);
      const tx = !s ? 'Luta registrada.' : m.winner === s.side ? m.round === 3 ? '<b>Você é o campeão da Copa!</b>' : `<b>Você passou! Está ${IN[m.round + 1]}.</b>` : m.winner ? (won ? `${foe} foi ainda melhor e passou.` : m.round === 3 ? 'Você é o vice-campeão.' : 'Você saiu da Copa desta semana.') : `Luta registrada. Agora falta ${foe} lutar contra o seu time.`;
      el.innerHTML = tx + (u.gained ? ` <i class="coin"></i>+${u.gained} PokéMoedas.` : '') + (u.rated ? ` Ranking: ${u.delta > 0 ? '+' : ''}${u.delta} pontos.` : '');
      if (m && m.winner && s && m.winner === s.side) Music.fx('catch');
    };
    setTimeout(send, Math.max(0, wait));
    $('#cpretry').addEventListener('click', send);
    $('#cpback').addEventListener('click', () => { if (!B.busy) back(); });
    Egg.step('battle').then(r => { const el = $('#begg'); if (el && r) el.innerHTML = Egg.line(r, 'Luta terminada'); });
    say(title);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cp]'); if (!b || b.disabled) return;
    const k = b.dataset.cp; Music.blip(880, .05);
    if (k === 'open') location.hash = 'copa';
    else if (k === 'join') act('pokehub_cup_join', { p_in: true }, () => 'Inscrição feita. Boa sorte!', 'Não foi possível entrar agora. Tente de novo.');
    else if (k === 'leave') act('pokehub_cup_join', { p_in: false }, () => 'Você saiu da Copa. Dá para voltar até quinta.', 'Não foi possível sair agora. Tente de novo.');
    else if (k === 'claim') claim();
    else if (k === 'play') play();
    else if (k === 'mt') location.hash = 'time';
    else if (k === 'team') { Duel.wantBuild(); location.hash = 'amigos'; }
    else if (k === 'raiox') { const s = status(); if (s && s.foe && s.foe.id) RaioX.open({ id: s.foe.id, nickname: s.foe.nickname, avatar: s.foe.avatar, cup: s.m.id, locked: s.k !== 'luta' }); }
  });

  // ----- resumo em Meu Time e em Batalha contra amigos
  function stripHtml(){
    const d = C.data, s = status(); if (!d || !s) return '';
    const n = d.entries.length, foe = s.foe ? esc(s.foe.nickname) : '';
    const tx = d.pending.length ? 'Tem prêmio pronto para resgatar!' : { inscricao: `Inscrições até quinta · ${n} ${n === 1 ? 'inscrito' : 'inscritos'}`, dentro: `Você está inscrito · ${n} ${n === 1 ? 'treinador' : 'treinadores'}`, luta: `${YOUR[s.m && s.m.round]} é hoje, contra ${foe}`.replace('quartas é', 'quartas são'),
      aguarda: `Falta ${foe} lutar contra o seu time`, espera: `Você está ${IN[s.m && s.m.round]}, contra ${foe}`, passou: `Você passou! Próxima luta: ${DAY[s.m && s.m.round + 1]}`, campeao: 'Você é o campeão da semana!', eliminado: 'Veja como está a chave', fora: 'Veja a chave da semana', vazia: 'Inscrições abrem na segunda', apurando: 'Apurando os resultados', usada: 'Veja a chave da semana' }[s.k];
    return `<button type="button" class="cp-strip${d.pending.length || s.k === 'luta' ? ' ready' : ''}" data-cp="open">${CUP}<span class="cp-stx"><b>Copa dos Amigos</b><small>${tx}</small></span><span class="cp-go" aria-hidden="true">›</span></button>`;
  }
  async function strip(sel){
    const paint = () => { const el = $(sel); if (el) el.innerHTML = stripHtml(); };
    paint(); if (!online()) return;
    try { await load(); } catch (e) { return; }
    paint();
  }
  Rank.onProfile(() => { C.data = null; badge(); });
  return { enter, leave, load, strip, begin, end, score, back, play, status, get data(){ return C.data; } };
})();
