// ---------- v37 (2026-12-19): Treinadores online (pedido do Gabriel). O site avisa o servidor a cada minuto que você está
// jogando e onde (mapa, batalha, pesca...). O botão "Online" do menu mostra quantos estão online agora e abre a lista,
// com o lugar de cada um e o botão Desafiar para quem tem time de batalha registrado. Regras no banco: migração 0033.
const Online = (() => {
  const O = { list: [], n: 0, timer: 0, lastPing: 0, busy: false, err: false };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const ids = () => ({ p_profile: Rank.me.id, p_secret: Rank.me.secret });
  const one = x => Array.isArray(x) ? x[0] : x;
  // lugar no jogo a partir do endereço (#mapa, #pesca...)
  const PLACE = { mapa: 'mapa', batalha: 'batalha', arena: 'batalha', ginasios: 'ginasio', amigos: 'duelo', torre: 'torre', viloes: 'viloes',
    captura: 'captura', pesca: 'pesca', fotos: 'fotos', concurso: 'concurso', reide: 'reide', escavacao: 'escavacao', laco: 'laco', masmorra: 'masmorra', pomar: 'pomar', insetos: 'insetos', pinball: 'pinball', cafe: 'cafe', carinho: 'carinho', creche: 'creche', evento: 'evento', fuga: 'fuga', jogo: 'quiz', dex: 'pokedex', pc: 'pc', market: 'market', luxo: 'loja', loja: 'loja',
    bolsa: 'pc', ovo: 'ovo', trocas: 'trocas', missoes: 'missoes', passe: 'passe' };
  const LABEL = { menu: 'No menu', mapa: 'Andando pelo mapa', batalha: 'Batalhando', ginasio: 'Nos Ginásios', duelo: 'Duelando com amigos', torre: 'Na Torre de Batalha',
    viloes: 'Enfrentando a Equipe Eclipse', captura: 'Capturando Pokémon', pesca: 'Pescando no lago', fotos: 'Fotografando no Bosque', concurso: 'Num Concurso Pokémon', reide: 'No Reide da semana', escavacao: 'Escavando na caverna', laco: 'No Laço Amigo', masmorra: 'Explorando a Masmorra', pomar: 'Cuidando do Pomar', insetos: 'No Concurso de Insetos', pinball: 'Jogando Pinball', cafe: 'Trabalhando no Café', carinho: 'Fazendo carinho num Pokémon', creche: 'Na Creche Pokémon', evento: 'No Evento do mês', fuga: 'No Safari fujão',
    quiz: 'Jogando Quem é?', pokedex: 'Vendo a Pokédex', pc: 'No PC', market: 'No Market', loja: 'Na Loja de Luxo', ovo: 'Cuidando do ovo', trocas: 'Nas trocas',
    missoes: 'Nas missões', passe: 'No Passe de Batalha' };
  const place = () => PLACE[(location.hash || '').replace('#', '')] || 'menu';
  const ago = t => { const s = Math.max(0, (Date.now() - Date.parse(t)) / 1000); return s < 90 ? 'agora' : s < 3600 ? `há ${Math.round(s / 60)} min` : `há ${Math.floor(s / 3600)} h`; };

  // ----- sinal de presença: ao abrir, a cada 60 s com a aba visível e ao mudar de tela
  async function ping(force){
    if (!online() || document.hidden || Site.only) return;
    if (!force && Date.now() - O.lastPing < 20000) return;
    O.lastPing = Date.now();
    try { const r = one(await Rank.rpc('pokehub_presence_ping', { ...ids(), p_place: place() })); O.n = r.online || 0; O.err = false; badge(); }
    catch (e) { O.err = true; console.warn('online', e.message); }
  }
  function start(){ clearInterval(O.timer); O.timer = setInterval(() => ping(true), 60000); ping(true); }
  addEventListener('hashchange', () => setTimeout(() => { if (Rank.me && !O.timer) start(); else ping(false); }, 400));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(true); });
  addEventListener('pagehide', () => {
    if (!online()) return;
    try { Rank.rpc('pokehub_presence_bye', ids()).catch(() => {}); } catch (e) {}
  });
  function badge(){ document.querySelectorAll('.ontag').forEach(t => { t.hidden = !O.n; t.textContent = O.n > 99 ? '99+' : O.n; }); }

  // ----- janela com a lista
  async function load(){
    O.list = (await Rank.rpc('pokehub_online', { p_limit: 100 })) || [];
    O.n = O.list.length; badge();
    return O.list;
  }
  function row(r, cos, me){
    const c = cos(r.profile_id) || {};
    const you = r.profile_id === me;
    return `<li class="on-row${you ? ' me' : ''}${c.card ? ' has-card' : ''}" style="${Cosm.card(c.card)}">
      <span class="on-av">${Cosm.av(avatarImg(r.avatar) || '', c.frame)}<i class="on-dot" aria-hidden="true"></i></span>
      <span class="on-who"><b>${Cosm.name(r.nickname, c.name_color, c.ribbon)}${you ? ' <em>(você)</em>' : ''}</b>${r.title ? `<small class="rtitle">${esc(r.title)}</small>` : ''}
        <small class="on-place">${esc(LABEL[r.place] || 'Jogando')} · online ${ago(r.since)}</small></span>
      ${you ? '' : r.has_team ? `<button class="btn on-duel" type="button" data-on-duel="${r.profile_id}" title="Desafiar o time de batalha de ${esc(r.nickname)}">Desafiar${r.rating != null ? `<small>${r.rating} pts</small>` : ''}</button>` : '<span class="on-noteam">Sem time</span>'}</li>`;
  }
  async function draw(){
    const m = Pop.el; if (!m || m.id !== 'onpop') return;
    const box = m.querySelector('.rwin');
    let cos = () => ({});
    try { const L = await load(); try { cos = await Cosm.many(L.map(r => r.profile_id)); } catch (e) {} }
    catch (e) { box.innerHTML = '<h2 class="rw-h">TREINADORES ONLINE</h2><div class="rnote">Não foi possível carregar a lista agora. Tente de novo.</div>'; return; }
    if (!Pop.el || Pop.el.id !== 'onpop') return;
    const me = Rank.me && Rank.me.id, L = O.list;
    box.innerHTML = `<h2 class="rw-h">TREINADORES ONLINE</h2>
      <p class="rw-sub"><b>${L.length}</b> ${L.length === 1 ? 'treinador jogando' : 'treinadores jogando'} agora. A lista mostra quem abriu o jogo nos últimos 3 minutos.</p>
      ${L.length ? `<ol class="on-list">${L.map(r => row(r, cos, me)).join('')}</ol>` : '<div class="rnote">Ninguém online agora.</div>'}
      <p class="rw-foot">Para desafiar alguém, você precisa de um time de batalha registrado (Batalha › Amigos). <button class="btn on-refresh" type="button" data-on-refresh>Atualizar</button></p>`;
  }
  async function open(){
    if (!Rank.me) { Rank.ask(open); return; }
    Pop.open('onpop', '<h2 class="rw-h">TREINADORES ONLINE</h2><div class="rnote">Carregando...</div>', 'Treinadores online');
    const m = Pop.el;
    m.addEventListener('click', async e => {
      if (e.target.closest('[data-on-refresh]')) { draw(); return; }
      const b = e.target.closest('[data-on-duel]'); if (!b) return;
      Pop.close(true); location.hash = 'amigos';
      await Duel.show(); Duel.challenge(b.dataset.onDuel);
    });
    if (!online()) { m.querySelector('.rwin').innerHTML = '<h2 class="rw-h">TREINADORES ONLINE</h2><div class="rnote">A lista de treinadores online precisa do servidor (Supabase). Entre com o seu perfil na versão publicada.</div>'; return; }
    await ping(true); draw();
    clearInterval(O.auto); O.auto = setInterval(() => { if (!Pop.el || Pop.el.id !== 'onpop') { clearInterval(O.auto); return; } draw(); }, 30000);
  }
  Rank.onProfile(() => { O.n = 0; badge(); if (Rank.me) start(); });
  // o perfil salvo é lido depois deste arquivo: começa assim que ele existir
  addEventListener('load', () => setTimeout(() => { if (Rank.me && !O.timer) start(); }, 800));
  return { open, ping, get n(){ return O.n; }, _o: O };
})();
