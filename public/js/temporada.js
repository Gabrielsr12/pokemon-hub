// ---------- v79 (2026-12-22): Temporada do mês (#temporada). Classificação mensal das batalhas entre amigos, com 5 faixas
// de prêmio e um pódio quando o mês vira. Tudo é contado e pago pelo banco (migração 0055), direto do histórico de duelos;
// os pontos de batalha do Ranking continuam sendo os da carreira. Season.strip() é o resumo que aparece em Meu Time,
// Batalha contra amigos e Ranking.
const Season = (() => {
  const N = { data: null, err: null, skew: 0, busy: false, clock: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const one = x => Array.isArray(x) ? x[0] : x;
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const nm = sid => (S.byId.get(sid) || [0, '#' + sid])[1];
  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const month = s => MES[+String(s).slice(5, 7) - 1] || '';
  const label = s => `${month(s)} de ${String(s).slice(0, 4)}`;
  const mons = r => (r.species || []).map((id, i) => S.front[id] ? `<img src="${(r.shiny || [])[i] && S.shiny[id] ? S.shiny[id] : S.front[id]}" alt="${esc(nm(id))}" title="${esc(nm(id))}" loading="lazy">` : '').join('');
  const COL = ['#93a9da', '#d98c52', '#c9d3e8', '#ffd34d', '#8fe3e0', '#e2a8ff'];

  function put(r){ N.data = r; N.err = null; N.skew = Date.parse(r.now) - Date.now(); badge(); return r; }
  async function load(){
    if (!online()) { N.data = null; badge(); return null; }
    try { return put(one(await Rank.rpc('pokehub_season_state', ids()))); }
    catch (e) { N.err = e; throw e; }
  }
  const left = () => N.data ? Math.max(0, Date.parse(N.data.ends_at) - Date.now() - N.skew) : 0;
  const daysLeft = () => N.data ? Math.max(1, Math.ceil(left() / 864e5)) : 99;
  function leftText(){
    const ms = left(), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    return d >= 1 ? `${d} ${d === 1 ? 'dia' : 'dias'} e ${h} h` : h ? `${h} h e ${m} min` : `${m} min`;
  }
  const points = () => N.data && N.data.mine ? N.data.mine.points : 0;
  const tierOf = p => N.data ? N.data.tiers.filter(t => p >= t.pts).pop() || null : null;
  const nextOf = p => N.data ? N.data.tiers.find(t => p < t.pts) || null : null;
  const medal = (n, big) => `<svg class="sn-med${big ? ' big' : ''}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="0" width="4" height="6" fill="#2a74c8"/><rect x="9" y="0" width="4" height="6" fill="#d6312b"/><rect x="4" y="5" width="8" height="11" fill="#1a1a1a"/><rect x="3" y="6" width="10" height="9" fill="#1a1a1a"/><rect x="5" y="6" width="6" height="9" fill="${COL[n]}"/><rect x="4" y="7" width="8" height="7" fill="${COL[n]}"/><rect x="5" y="7" width="2" height="2" fill="#fff" opacity=".7"/><rect x="7" y="9" width="2" height="3" fill="#1a1a1a" opacity=".45"/></svg>`;
  const CROWN = '<svg class="sn-crown" viewBox="0 0 16 12" shape-rendering="crispEdges" role="img" aria-label="Campeão da última temporada"><rect x="1" y="2" width="14" height="10" fill="#1a1a1a"/><rect x="2" y="3" width="2" height="8" fill="#ffd34d"/><rect x="7" y="1" width="2" height="10" fill="#ffd34d"/><rect x="12" y="3" width="2" height="8" fill="#ffd34d"/><rect x="2" y="6" width="12" height="5" fill="#ffd34d"/><rect x="7" y="7" width="2" height="2" fill="#d6312b"/></svg>';

  function badge(){
    const n = N.data ? N.data.pending.length : 0;
    document.querySelectorAll('.sntag').forEach(t => { t.hidden = !n; t.textContent = n; });
    try { Notice.refresh(); } catch (e) {}
  }

  // ----- tela
  const body = () => $('#snbody');
  const rw = list => list.map(r => `<span class="sn-rw">${Reward.icon(r)}<em>${esc(Reward.name(r))}</em></span>`).join('');
  function draw(msg){
    const b = body(), d = N.data; if (!b || !d) return;
    const me = d.mine, p = points(), cur = tierOf(p), nx = nextOf(p), max = d.tiers[d.tiers.length - 1].pts, champ = d.champions[0];
    const open = d.rivals.filter(r => !r.done), done = d.rivals.length - open.length;
    // a barra tem uma parte igual para cada faixa, para as marcas caberem no celular
    const k = nx ? d.tiers.indexOf(nx) : d.tiers.length, lo = k ? d.tiers[k - 1].pts : 0;
    const pct = nx ? (k + (p - lo) / (nx.pts - lo)) / d.tiers.length * 100 : 100;
    const lastS = d.last.length ? new Date(Date.UTC(+d.season.slice(0, 4), +d.season.slice(5, 7) - 2, 1)).toISOString().slice(0, 10) : null;
    b.innerHTML = `<section class="sn-hero"><div class="sn-htop"><div><small>BATALHA ENTRE AMIGOS</small><h2>Temporada de ${esc(label(d.season))}</h2></div>
        <div class="sn-left"><small>Termina em</small><b data-sn-left>${leftText()}</b></div></div>
      <div class="sn-me">${medal(cur ? cur.n : 0, true)}<div class="sn-metx"><b>${cur ? 'Faixa ' + esc(cur.name) : 'Ainda sem faixa'}</b>
          <span>${nx ? `${falt(nx.pts - p)} <b>${nx.pts - p}</b> ponto${nx.pts - p === 1 ? '' : 's'} para a faixa ${esc(nx.name)}` : 'Você chegou à faixa mais alta!'}</span></div>
        <div class="sn-nums"><div><b class="num">${fmt(p)}</b><small>pontos</small></div><div><b class="num">${me ? me.pos + 'º' : '-'}</b><small>lugar</small></div></div></div>
      <div class="sn-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.min(p, max)}" aria-label="Pontos da temporada"><i style="width:${pct.toFixed(1)}%"></i></div>
      ${d.pending.length ? `<div class="sn-claim"><div><b>${d.pending.length === 1 ? 'Prêmio pronto' : d.pending.length + ' prêmios prontos'}</b><span>${d.pending.map(x => esc(x.label) + (x.season !== d.season ? ` (${esc(month(x.season))})` : '')).join(', ')}</span></div><button class="btn primary" data-sn="claim" ${N.busy ? 'disabled' : ''}>Resgatar${d.pending.length > 1 ? ' tudo' : ''}</button></div>` : ''}
      <div class="sn-msg" role="status">${msg || ''}</div></section>

      <section class="sn-sec"><h3>FAIXAS E PRÊMIOS</h3><ol class="sn-tiers">${d.tiers.map(t => { const got = d.claimed.includes('faixa' + t.n), ok = p >= t.pts;
        return `<li class="${got ? 'got' : ok ? 'ok' : ''}">${medal(t.n)}<b>${esc(t.name)}</b><small>${t.pts} pontos</small>${rw(t.rw)}<span class="sn-st">${got ? '✓ Resgatado' : ok ? 'Pronto' : `${falt(t.pts - p)} ${t.pts - p}`}</span></li>`; }).join('')}</ol></section>

      <section class="sn-sec"><h3>VALEM PONTOS HOJE</h3>
        ${open.length ? `<div class="sn-riv">${open.map(r => `<div class="sn-rv">${avatarImg(r.avatar) || ''}<span class="sn-who"><b>${esc(r.nickname)}</b><small>${fmt(r.rating)} de batalha · vencer vale <b>+${r.win}</b></small></span><span class="sn-mons">${mons(r)}</span><button class="btn primary" data-sn-duel="${r.profile_id}">Desafiar</button></div>`).join('')}</div>`
          : `<div class="rnote">${done ? 'Você já duelou com todos hoje. Amanhã eles valem pontos de novo.' : 'Nenhum outro treinador tem um time registrado ainda. Chame os amigos!'}</div>`}
        ${open.length && done ? `<p class="sn-foot">${done === 1 ? '1 treinador já valeu' : done + ' treinadores já valeram'} pontos hoje e volta${done === 1 ? '' : 'm'} amanhã.</p>` : ''}</section>

      <section class="sn-sec"><h3>CLASSIFICAÇÃO DO MÊS</h3>
        ${d.rows.length ? `<ol class="rlist">${d.rows.map(r => `<li class="${Rank.me && r.profile_id === Rank.me.id ? 'me' : ''}${r.pos <= 3 ? ' top' + r.pos : ''}"><span class="rpos num">${r.pos}</span>${avatarImg(r.avatar) || '<span></span>'}
          <span class="rnick">${esc(r.nickname)}${champ && champ.profile_id === r.profile_id && d.last.length ? ' ' + CROWN : ''}<small>${r.wins} V · ${r.losses} D · ${r.defenses} ${r.defenses === 1 ? 'defesa' : 'defesas'}</small></span><span class="rteam">${mons(r)}</span><span class="rscore num">${fmt(r.points)}</span></li>`).join('')}</ol>`
          : '<div class="rnote">Ninguém pontuou neste mês ainda. Seja o primeiro!</div>'}
        <div class="sn-pod"><b>Prêmio extra quando o mês virar</b><ul>${d.podium.map(x => `<li><span class="sn-pos p${x.pos}">${x.pos}º</span>${rw(x.rw)}</li>`).join('')}</ul></div></section>

      ${d.last.length ? `<section class="sn-sec"><h3>PÓDIO DE ${esc(month(lastS)).toUpperCase()}</h3><ul class="sn-last">${d.last.map(r => `<li class="p${r.pos}${r.me ? ' me' : ''}"><span class="sn-pos p${r.pos}">${r.pos}º</span>${avatarImg(r.avatar) || ''}<span class="sn-who"><b>${esc(r.nickname)}</b><small>${fmt(r.points)} pontos</small></span><span class="sn-mons">${mons(r)}</span></li>`).join('')}</ul></section>` : ''}
      ${d.champions.length > 1 ? `<section class="sn-sec"><h3>CAMPEÕES</h3><ul class="sn-hall">${d.champions.map(c => `<li>${avatarImg(c.avatar) || ''}<span class="sn-who"><b>${esc(c.nickname)}</b><small>${esc(label(c.season))} · ${fmt(c.points)} pontos</small></span></li>`).join('')}</ul></section>` : ''}

      <details class="sn-how"><summary>Como funcionam os pontos</summary><ul>
        <li>Vencer um duelo: <b>${d.rules.win} pontos</b>. Contra quem tem mais pontos de batalha que você: <b>${d.rules.strong}</b>.</li>
        <li>Seu time defender um desafio: <b>${d.rules.defense} pontos</b>. Perder atacando: <b>${d.rules.loss}</b>. Desistir não dá nada.</li>
        <li>Só o primeiro duelo do dia contra cada treinador vale. Os pontos da temporada nunca diminuem.</li>
        <li>Todo mês começa do zero. Os pontos de batalha do Ranking são da carreira e não zeram.</li>
        <li>O pódio pede pelo menos ${d.rules.podium_min} pontos. Empate: fica na frente quem venceu mais atacando.</li></ul></details>`;
  }
  const errHtml = e => `<div class="rnote">${/function|404|PGRST202/i.test(String(e && e.message)) ? 'O servidor ainda não tem a temporada (falta a migração 0055).' : 'Não foi possível abrir a temporada agora. Verifique a conexão e tente de novo.'}</div>`;
  async function enter(){
    const b = body(); if (!b) return;
    if (!online()) { b.innerHTML = '<div class="rnote">A temporada precisa do servidor online. Entre com o seu perfil para participar.</div>'; return; }
    if (N.data) draw(); else b.innerHTML = '<div class="rnote">Carregando a temporada...</div>';
    try { await load(); if (!N.busy) draw(); } catch (e) { console.warn('temporada', e.message); if (!N.data) b.innerHTML = errHtml(e); }
    clearInterval(N.clock);
    if ($('#snview').hidden) return;
    N.clock = setInterval(() => {
      const el = document.querySelector('[data-sn-left]'); if (el) el.textContent = leftText();
      if (N.data && !left()) { clearInterval(N.clock); N.clock = 0; setTimeout(() => { if (!$('#snview').hidden) enter(); }, 5000); }
    }, 20000);
  }
  function leave(){ clearInterval(N.clock); N.clock = 0; }

  async function claim(){
    if (N.busy) return; N.busy = true; draw();
    try {
      const r = put(one(await Rank.rpc('pokehub_season_claim', ids()))), got = r.got || [];
      N.busy = false;
      if (got.length) {
        Music.fx('catch'); Reward.refresh(r.coins);
        const dg = got.filter(g => g.kind === 'diamonds').reduce((t, g) => t + g.qty, 0); if (dg && Gem.v != null) Gem.set(Gem.v + dg);
        // soma o que veio repetido em faixas diferentes
        const sum = new Map(); got.forEach(g => { const c = sum.get(g.kind) || { ...g, qty: 0, coins: 0 }; c.qty += g.qty || 0; sum.set(g.kind, c); });
        const extra = got.reduce((t, g) => t + (g.kind === 'coins' ? 0 : g.coins || 0), 0);   // o que não coube na Bolsa
        draw(`Você recebeu ${esc(Reward.gotText([...sum.values()]))}!${extra ? ` O que não coube na Bolsa virou mais ${fmt(extra)} PokéMoedas.` : ''}`);
      } else draw('Esses prêmios já tinham sido resgatados.');
    } catch (e) { N.busy = false; Music.fx('nope'); draw('Não foi possível resgatar agora. Tente de novo.'); }
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-sn="claim"]'); if (c) { claim(); return; }
    const g = e.target.closest('[data-sn="open"]'); if (g) { Music.blip(880, .05); location.hash = 'temporada'; return; }
    const d = e.target.closest('[data-sn-duel]'); if (!d || d.disabled) return;
    d.disabled = true; Duel.from(d.dataset.snDuel);
  });

  // ----- resumo nas outras telas
  function stripHtml(){
    const d = N.data; if (!d) return '';
    const p = points(), cur = tierOf(p), nx = nextOf(p), open = d.rivals.filter(r => !r.done).length;
    return `<button type="button" class="sn-strip${d.pending.length ? ' ready' : ''}" data-sn="open">${medal(cur ? cur.n : 0)}<span class="sn-stx"><b>Temporada de ${esc(month(d.season))}</b>
      <small>${d.mine ? `${d.mine.pos}º lugar · ${fmt(p)} pontos` : 'Você ainda não pontuou'}${nx ? ` · faltam ${nx.pts - p} para ${esc(nx.name)}` : ''}</small>
      <small>${d.pending.length ? 'Tem prêmio pronto para resgatar!' : open ? `${open} ${open === 1 ? 'treinador ainda vale' : 'treinadores ainda valem'} pontos hoje` : `Termina em ${leftText()}`}</small></span><span class="sn-go" aria-hidden="true">›</span></button>`;
  }
  async function strip(sel){
    const paint = () => { const el = $(sel); if (el) el.innerHTML = stripHtml(); };
    paint(); if (!online()) return;
    try { await load(); } catch (e) { return; }
    paint();
  }
  // fim do duelo: quanto entrou na temporada (r = resposta do pokehub_duel_end)
  async function afterDuel(r, won, el){
    const old = N.data ? points() : null, oldPend = N.data ? N.data.pending.length : 0;
    try { await load(); } catch (e) { return; }
    if (!el || !el.isConnected || !N.data.mine) return;
    const gain = !r.rated ? 0 : old != null ? points() - old : won ? N.data.rules[r.delta > 16 ? 'strong' : 'win'] : N.data.rules.loss;
    const fresh = N.data.pending.length > oldPend, m = N.data.mine;
    el.insertAdjacentHTML('afterend', `<button type="button" class="sn-end" data-sn="open">${medal((tierOf(m.points) || { n: 0 }).n)}<span>Temporada: ${gain > 0 ? `<b>+${gain} pontos</b>, ` : ''}${m.points} no mês, ${m.pos}º lugar.${fresh ? ' <b>Prêmio novo!</b>' : ''}</span></button>`);
  }
  Rank.onProfile(() => { N.data = null; badge(); });
  return { enter, leave, load, strip, afterDuel, daysLeft, get data(){ return N.data; } };
})();
