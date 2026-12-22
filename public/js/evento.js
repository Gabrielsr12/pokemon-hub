// ---------- v46 (2026-12-19): Evento do mês (#evento). Ideia dos filmes Pokémon, com histórias próprias: cada mês tem um
// Pokémon estrela e tipos em destaque. Os pontos são os Pokémon desses tipos que você conseguiu no mês (migração 0039);
// quatro prêmios por mês, o último é o próprio Pokémon estrela.
const MonthEvent = (() => {
  const E = { st: null, busy: false, active: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  const body = () => $('#evbody');
  const say = t => { const m = $('#evmsg'); if (m) m.innerHTML = t; };
  const ITEM = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/';
  const ART = sp => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${sp}.png`;
  const fmt = n => Math.round(n).toLocaleString('pt-BR');
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const prize = t => t.kind === 'coins' ? { img: `<i class="coin ev-coin" aria-hidden="true"></i>`, n: `${t.qty} PokéMoedas` }
    : t.kind === 'ultra' ? { img: `<img src="${ITEM}ultra-ball.png" alt="">`, n: `${t.qty} Ultra Balls` }
    : t.kind === 'diamonds' ? { img: `<i class="gem ev-gem" aria-hidden="true"></i>`, n: `${t.qty} Diamante` }
    : { img: `<img src="${S.front[E.st.star] || ''}" alt="">`, n: `${Safari.nameOf(E.st.star)} nível 30` };

  async function load(){
    E.st = null;
    if (online()) { try { E.st = one(await Rank.rpc('pokehub_event_state', ids())); } catch (e) { console.warn('evento', e.message); } }
    hud();
  }
  function hud(){
    const s = E.st;
    $('#evpts').innerHTML = `Pontos <b>${s ? s.points : 0}</b>`;
    const d = s ? Math.max(0, Math.ceil((new Date(s.ends_at) - new Date(s.server_now)) / 864e5)) : 0;
    $('#evdays').textContent = s ? (d <= 1 ? 'ÚLTIMO DIA' : `FALTAM ${d} DIAS`) : 'EVENTO DO MÊS';
  }
  function draw(){
    if (!E.active) return;
    const s = E.st;
    if (!s) { body().innerHTML = `<p class="ev-off">O evento do mês guarda os seus pontos no servidor. ${online() ? 'Sem conexão agora: tente de novo daqui a pouco.' : 'Entre com a sua conta (apelido e chave) para participar.'}</p>`; return; }
    const top = s.tiers[s.tiers.length - 1].pts, pct = Math.min(100, s.points / top * 100), mes = MES[+s.ym.slice(5, 7) - 1];
    body().innerHTML = `<div class="ev-home ev-${esc(s.key)}">
      <section class="ev-poster">
        <div class="ev-art"><img src="${ART(s.star)}" alt="${esc(Safari.nameOf(s.star))}" onerror="this.src='${S.front[s.star] || ''}'"></div>
        <div class="ev-txt"><small class="ev-kick">EVENTO DE ${esc(mes.toUpperCase())}</small><h3>${esc(s.title)}</h3><p>${esc(s.story)}</p>
          <div class="ev-types"><span>Contam pontos:</span>${s.types.map(typeTag).join('')}</div></div>
      </section>
      <section class="ev-track">
        <div class="ev-trackh"><h3>SEUS PONTOS: ${s.points}</h3><small>Cada Pokémon desses tipos que você consegue neste mês vale 1 ponto (brilhante vale 3).</small></div>
        <div class="ev-bar"><i style="width:${pct.toFixed(1)}%"></i>${s.tiers.map(t => `<b class="ev-mark${s.points >= t.pts ? ' on' : ''}" style="left:${t.pts / top * 100}%">${t.pts}</b>`).join('')}</div>
        <div class="ev-tiers">${s.tiers.map(t => { const p = prize(t), got = s.claimed.includes(t.n), ok = s.points >= t.pts;
          return `<div class="ev-tier${got ? ' got' : ok ? ' ok' : ''}${t.kind === 'star' ? ' star' : ''}"><span class="ev-ti">${p.img}</span><b>${esc(p.n)}</b><small>${t.pts} pontos</small>
            ${got ? '<span class="ev-done">Pego ✓</span>' : `<button type="button" class="btn${ok ? ' primary' : ''}" data-tier="${t.n}" ${ok ? '' : 'disabled'}>${ok ? 'PEGAR' : `${falt(t.pts - s.points)} ${t.pts - s.points}`}</button>`}</div>`; }).join('')}</div>
      </section>
      <section class="ev-town"><span>A vila inteira já juntou <b>${fmt(s.town_points)}</b> pontos neste evento${s.players ? `, com ${s.players} treinador${s.players > 1 ? 'es' : ''}` : ''}.</span>
        <span class="ev-go"><a class="btn" href="#mapa">Ir para a grama alta</a><a class="btn" href="#pesca">Pescar</a></span></section></div>`;
  }
  async function claim(n){
    if (E.busy) return; E.busy = true;
    try {
      let r; try { r = one(await Rank.rpc('pokehub_event_claim', { ...ids(), p_tier: n })); }
      catch (e) { Music.fx('nope'); say(/insuficientes/.test(e.message) ? 'Ainda faltam pontos para esse prêmio.' : /ja pegou/.test(e.message) ? 'Você já pegou esse prêmio.' : 'Não deu para pegar o prêmio agora. Tente de novo.'); return; }
      E.st = r; hud(); draw(); Music.fx('catch');
      const g = r.gift || {};
      if (g.kind === 'coins') Market.credit(g.qty, r.coins);
      else if (g.kind === 'diamonds') { if (typeof Gem !== 'undefined' && Gem.v != null) Gem.set(Gem.v + g.qty); }
      else if (g.coins) Market.credit(g.coins, r.coins);
      if (g.kind === 'star') {
        if (typeof FX !== 'undefined' && FX.confetti) try { FX.confetti(); } catch (e) {}
        try { await Safari.load(); } catch (e) {}
        Pop.open('evstar', `<h2 class="rw-h">${esc(Safari.nameOf(g.species).toUpperCase())} VEIO COM VOCÊ!</h2><div class="ev-born"><img src="${(g.shiny && S.shiny && S.shiny[g.species]) || S.front[g.species] || ''}" alt=""></div>
          <p class="rw-sub">O Pokémon estrela de <b>${esc(r.title)}</b>${g.shiny ? ' (★ brilhante!)' : ''} foi para o seu PC no nível ${g.level}.</p>`, 'Prêmio do evento');
        say(`<b>${esc(Safari.nameOf(g.species))}</b> está no seu PC!`);
      } else {
        const txt = g.kind === 'coins' ? `+${g.qty} PokéMoedas` : g.kind === 'ultra' ? (g.qty ? `+${g.qty} Ultra Balls` : `Bolsa cheia: virou ${g.coins} PokéMoedas`) : `+${g.qty} Diamante`;
        say(`Prêmio pego: <b>${esc(txt)}</b>!`);
      }
    } finally { E.busy = false; }
  }
  $('#evbody').addEventListener('click', e => { const t = e.target.closest('[data-tier]'); if (t && !t.disabled) claim(+t.dataset.tier); });

  async function enter(){
    E.active = true; say('');
    body().innerHTML = '<div class="rnote">Abrindo o cartaz do evento...</div>';
    await Promise.all([Safari.loaded ? null : Safari.load(), load()]);
    draw();
  }
  function leave(){ E.active = false; }
  Rank.onProfile(() => { E.st = null; });
  return { enter, leave, load, _e: E, claim };
})();
