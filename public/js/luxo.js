// ---------- Skins de Pokémon e a LOJA DE LUXO do POKE HUB (v27/v28, migrações 0026 e 0027)
// Tudo na Loja de Luxo é comprado com Diamantes (800 PokéMoedas = 1): skins, cosméticos do treinador, troca de nome
// e o Passe Premium. Preços e nomes vêm do catálogo no banco (pokehub_shop_item, preço em Diamantes).
// Sprites das skins, só 2D: Showdown gen5ani (animada) → Showdown gen5 → PokeAPI pokemon/<spr>.png.
const LUXO_GROUPS = [
  { g: 'cap', name: 'PIKACHU DE BONÉ', desc: 'Pikachu com os bonés de cada jornada.' },
  { g: 'cos', name: 'PIKACHU COSPLAY', desc: 'As fantasias de concurso do Pikachu.' },
  { g: 'viv', name: 'VIVILLON', desc: 'Padrões de asas do mundo todo.' },
  { g: 'saw', name: 'SAWSBUCK', desc: 'As estações do ano nos galhos.' },
  { g: 'flo', name: 'FLOETTE', desc: 'Cada uma com a sua flor.' },
  { g: 'fur', name: 'FURFROU NO SALÃO', desc: 'Tosa e figurino de luxo.' }];
const LUXO = [
  { f: 'rock-star', sp: 25, spr: '10080', g: 'cos', name: 'Pikachu Roqueira', desc: 'Jaqueta de couro e topete de estrela do rock.' },
  { f: 'belle', sp: 25, spr: '10081', g: 'cos', name: 'Pikachu Bela', desc: 'Vestido azul e laço de gala.' },
  { f: 'pop-star', sp: 25, spr: '10082', g: 'cos', name: 'Pikachu Pop Star', desc: 'Saia rosa, laço e muito brilho.' },
  { f: 'phd', sp: 25, spr: '10083', g: 'cos', name: 'Pikachu Ph.D.', desc: 'Óculos e chapéu de formatura.' },
  { f: 'libre', sp: 25, spr: '10084', g: 'cos', name: 'Pikachu Libre', desc: 'Máscara e capa de luta livre.' },
  { f: 'cosplay', sp: 25, spr: '10085', g: 'cos', name: 'Pikachu Cosplay', desc: 'O vestido de concurso original.' },
  { f: 'original-cap', sp: 25, spr: '10094', g: 'cap', name: 'Pikachu Boné Original', desc: 'O boné da primeira jornada.' },
  { f: 'hoenn-cap', sp: 25, spr: '10095', g: 'cap', name: 'Pikachu Boné de Hoenn', desc: 'Boné vermelho e preto de Hoenn.' },
  { f: 'sinnoh-cap', sp: 25, spr: '10096', g: 'cap', name: 'Pikachu Boné de Sinnoh', desc: 'Boné azul e branco de Sinnoh.' },
  { f: 'unova-cap', sp: 25, spr: '10097', g: 'cap', name: 'Pikachu Boné de Unova', desc: 'Boné vermelho de Unova.' },
  { f: 'kalos-cap', sp: 25, spr: '10098', g: 'cap', name: 'Pikachu Boné de Kalos', desc: 'Boné vermelho e azul de Kalos.' },
  { f: 'alola-cap', sp: 25, spr: '10099', g: 'cap', name: 'Pikachu Boné de Alola', desc: 'Boné listrado de Alola.' },
  { f: 'partner-cap', sp: 25, spr: '10148', g: 'cap', name: 'Pikachu Boné Parceiro', desc: 'O boné de "Eu escolho você!".' },
  { f: 'world-cap', sp: 25, spr: '10160', g: 'cap', name: 'Pikachu Boné Mundial', desc: 'O boné do campeão mundial. A skin mais rara.' },
  { f: 'fancy', sp: 666, spr: '666-fancy', g: 'viv', name: 'Vivillon Festa', desc: 'Asas de confete do evento especial.' },
  { f: 'poke-ball', sp: 666, spr: '666-poke-ball', g: 'viv', name: 'Vivillon Poké Ball', desc: 'Asas com o desenho da Poké Bola.' },
  { f: 'polar', sp: 666, spr: '666-polar', g: 'viv', name: 'Vivillon Polar', desc: 'Asas de neve e gelo.' },
  { f: 'monsoon', sp: 666, spr: '666-monsoon', g: 'viv', name: 'Vivillon Monção', desc: 'Asas de nuvens de tempestade.' },
  { f: 'ocean', sp: 666, spr: '666-ocean', g: 'viv', name: 'Vivillon Oceano', desc: 'Asas do pôr do sol na praia.' },
  { f: 'garden', sp: 666, spr: '666-garden', g: 'viv', name: 'Vivillon Jardim', desc: 'Asas de folhas verdes.' },
  { f: 'sun', sp: 666, spr: '666-sun', g: 'viv', name: 'Vivillon Sol', desc: 'Asas de sol tropical.' },
  { f: 'elegant', sp: 666, spr: '666-elegant', g: 'viv', name: 'Vivillon Elegante', desc: 'Asas de leque oriental.' },
  { f: 'summer', sp: 586, spr: '586-summer', g: 'saw', name: 'Sawsbuck Verão', desc: 'Galhos cheios de folhas de verão.' },
  { f: 'autumn', sp: 586, spr: '586-autumn', g: 'saw', name: 'Sawsbuck Outono', desc: 'Galhos de folhas vermelhas.' },
  { f: 'winter', sp: 586, spr: '586-winter', g: 'saw', name: 'Sawsbuck Inverno', desc: 'Galhos cobertos de neve.' },
  { f: 'blue', sp: 670, spr: '670-blue', g: 'flo', name: 'Floette Azul', desc: 'Segurando uma flor azul.' },
  { f: 'white', sp: 670, spr: '670-white', g: 'flo', name: 'Floette Branca', desc: 'Segurando uma flor branca.' },
  { f: 'orange', sp: 670, spr: '670-orange', g: 'flo', name: 'Floette Laranja', desc: 'Segurando uma flor laranja.' },
  { f: 'heart', sp: 676, spr: '676-heart', g: 'fur', name: 'Furfrou Coração', desc: 'Tosa em forma de coração.' },
  { f: 'star', sp: 676, spr: '676-star', g: 'fur', name: 'Furfrou Estrela', desc: 'Tosa de estrela.' },
  { f: 'diamond', sp: 676, spr: '676-diamond', g: 'fur', name: 'Furfrou Diamante', desc: 'Tosa de diamante.' },
  { f: 'debutante', sp: 676, spr: '676-debutante', g: 'fur', name: 'Furfrou Debutante', desc: 'Laços e cachos de baile.' },
  { f: 'matron', sp: 676, spr: '676-matron', g: 'fur', name: 'Furfrou Madame', desc: 'Penteado de madame.' },
  { f: 'dandy', sp: 676, spr: '676-dandy', g: 'fur', name: 'Furfrou Dândi', desc: 'Bigode e cartola de cavalheiro.' },
  { f: 'la-reine', sp: 676, spr: '676-la-reine', g: 'fur', name: 'Furfrou La Reine', desc: 'Estilo de rainha.' },
  { f: 'kabuki', sp: 676, spr: '676-kabuki', g: 'fur', name: 'Furfrou Kabuki', desc: 'Pintura de teatro kabuki.' },
  { f: 'pharaoh', sp: 676, spr: '676-pharaoh', g: 'fur', name: 'Furfrou Faraó', desc: 'Figurino de faraó.' }];
const LUXO_BY = new Map(LUXO.map(x => [x.f, x]));
const LUXO_PNG = x => 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/' + x.spr + '.png';
// nome no Showdown: pikachu-rockstar, pikachu-original (boné), furfrou-lareine, vivillon-pokeball, sawsbuck-summer, floette-blue
const LUXO_BASE = { 25: 'pikachu', 676: 'furfrou', 666: 'vivillon', 586: 'sawsbuck', 670: 'floette' };
const LUXO_SD = x => LUXO_BASE[x.sp] + '-' + x.f.replace(/-cap$/, '').replace(/-/g, '');
const LUXO_GIF = x => 'https://play.pokemonshowdown.com/sprites/gen5ani/' + LUXO_SD(x) + '.gif';
const LUXO_PIX = x => 'https://play.pokemonshowdown.com/sprites/gen5/' + LUXO_SD(x) + '.png';
// sprite de um Pokémon do PC (com skin, brilhante ou normal)
function catchSprite(c){
  const L = c && c.form && LUXO_BY.get(c.form);
  if (L) return LUXO_PNG(L);
  return (c.shiny && S.shiny[c.species]) || S.front[c.species] || '';
}
const luxoName = c => { const L = c && c.form && LUXO_BY.get(c.form); return L ? L.name : null; };

const Loja = (() => {
  const X = { active: false, busy: false, tab: 'skins', data: null };
  const TABS = [['skins', 'SKINS'], ['visual', 'VISUAL'], ['nome', 'NOME'], ['diamantes', 'DIAMANTES'], ['passe', 'PASSE']];
  const body = () => $('#ljbody');
  const msg = t => { const el = $('#ljmsg'); if (el) { el.textContent = t || ''; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); } };
  const owned = c => X.data && X.data.owned.includes(c);
  const items = cat => X.data.items.filter(i => i.cat === cat);
  const item = code => X.data.items.find(i => i.code === code);
  const spImg = L => SPR.img(LUXO_GIF(L), { alt2: LUXO_PIX(L), fb: `<img class="spr" src="${LUXO_PNG(L)}" alt="">`, cls: 'lx-spr', alt: L.name, lazy: true });

  async function load(){ X.data = rwOne(await Rank.rpc('pokehub_shop_state', rwIds())); if (X.data.coins != null) Market.setCoins(X.data.coins); Gem.set(X.data.diamonds); syncMe(); return X.data; }
  function syncMe(){ const e = X.data && X.data.equip; if (e) Rank.setCos(e); }

  const tabs = () => `<div class="bmodes lj-tabs" role="tablist" aria-label="Seções da loja">${TABS.map(([k, l]) => `<button role="tab" data-lt="${k}" aria-selected="${X.tab === k}">${l}</button>`).join('')}</div>`;
  const buyBtn = (it, extra) => `<button class="btn primary lj-buy" data-buy="${esc(it.code)}" ${X.busy ? 'disabled' : ''}>${extra || 'Comprar'} · ${Gem.n(it.price)}</button>`;

  // ----- skins de Pokémon
  function drawSkins(){
    const worn = new Map(X.data.worn.map(w => [w.form, w]));
    return LUXO_GROUPS.map(G => {
      const list = LUXO.filter(L => L.g === G.g && item('skin:' + L.f));
      if (!list.length) return '';
      return `<section class="lj-sec"><h3>${G.name}<small>${G.desc}</small></h3><div class="lj-grid">${list.map(L => {
        const it = item('skin:' + L.f), mine = owned('skin:' + L.f), w = worn.get(L.f), base = Safari.nameOf(L.sp), rare = Number(it.price) >= 49;
        return `<div class="lj-card skin${mine ? ' own' : ''}${rare ? ' rare' : ''}">
          ${rare ? '<span class="lj-tag">RARA</span>' : ''}<div class="lj-pic">${spImg(L)}</div>
          <h4>${esc(L.name)}</h4><p>${esc(L.desc)}</p>
          ${mine ? `<span class="lj-own">${w ? 'VESTINDO UM ' + esc(base.toUpperCase()) : 'SUA · GUARDADA'}</span><button class="btn" data-wear="${L.f}">Guarda-roupa</button>`
            : `<small class="lj-get">Chega um ${esc(base)} novo vestindo a skin, direto no PC.</small>${buyBtn(it)}`}</div>`; }).join('')}</div></section>`;
    }).join('');
  }

  // ----- molduras, cores do nome, faixas e cartões
  function drawVisual(){
    const me = Rank.me, eq = X.data.equip || {}, av = avatarImg(me.avatar) || '';
    const SL = { frame: ['frame', 'MOLDURAS DO AVATAR', 'Aparecem no seu avatar do menu, do perfil e do ranking.', Cosm.FRAMES, 'Moldura '],
      color: ['name_color', 'CORES DO NOME', 'Seu apelido colorido no perfil e no ranking.', Cosm.COLORS, 'Nome '],
      ribbon: ['ribbon', 'FAIXAS', 'Uma faixa ao lado do seu nome.', Cosm.RIBBONS, 'Faixa '],
      card: ['card', 'CARTÃO DE TREINADOR', 'Fundo do seu cartão no perfil e no ranking.', {}, 'Cartão '] };
    return Object.entries(SL).map(([cat, [slot, title, sub, names, pfx]]) => {
      const pre = cat + ':';
      // itens à venda + exclusivos do passe que você já tem
      const codes = items(cat).map(i => i.code); for (const o of X.data.owned) if (o.startsWith(pre) && !codes.includes(o)) codes.push(o);
      return `<section class="lj-sec"><h3>${title}<small>${sub}</small></h3><div class="lj-grid small">${codes.map(code => {
        const k = code.slice(pre.length), it = item(code), mine = owned(code), on = eq[slot] === k;
        const label = it ? it.name : pfx + (names[k] || k);
        const prev = cat === 'frame' ? `<span class="lj-av">${Cosm.av(av, k)}</span>` : cat === 'color' ? `<span class="lj-nm">${Cosm.name(me.nickname, k)}</span>`
          : cat === 'ribbon' ? `<img class="lj-rib" src="${Cosm.ribbonSrc(k)}" alt="">` : `<span class="lj-cardp has-card" style="${Cosm.card(k)}">${Cosm.av(av, eq.frame)}<b>${Cosm.name(me.nickname, eq.name_color)}</b></span>`;
        return `<div class="lj-card${mine ? ' own' : ''}${on ? ' on' : ''}">${!it ? '<span class="lj-tag pass">PASSE</span>' : ''}<div class="lj-prev">${prev}</div><h4>${esc(label)}</h4>
          ${mine ? (on ? `<button class="btn" data-eq="${slot}" data-k="">Em uso · tirar</button>` : `<button class="btn primary" data-eq="${slot}" data-k="${esc(k)}">Usar</button>`) : it ? buyBtn(it) : '<small>Só no Passe Premium</small>'}</div>`; }).join('')}</div></section>`;
    }).join('');
  }

  // ----- nome personalizado
  function drawNome(){
    const d = X.data, it = item('rename'), eq = d.equip || {};
    return `<section class="lj-sec"><h3>NOME PERSONALIZADO<small>Trocar o apelido do treinador gasta 1 troca de nome. O avatar muda de graça em Editar perfil.</small></h3>
      <div class="lj-name"><div class="lj-namecur"><small>SEU NOME AGORA</small><b>${Cosm.name(d.nickname, eq.name_color, eq.ribbon)}</b>
        <span>Trocas de nome disponíveis: <b class="num">${d.rename_credits}</b></span></div>
        <form class="lj-nameform" data-rename><label><span>Novo apelido</span><input name="nick" maxlength="16" autocomplete="off" placeholder="2 a 16 letras" ${d.rename_credits ? '' : 'disabled'}></label>
          <button class="btn primary" ${d.rename_credits && !X.busy ? '' : 'disabled'}>Trocar nome</button></form>
        ${it ? `<div class="lj-namebuy"><span>${esc(it.descr)}</span>${buyBtn(it, 'Comprar troca')}</div>` : ''}</div>
      <p class="rw-foot">Quer o nome colorido ou com faixa? Veja a aba VISUAL. O Passe Premium também dá 1 troca de nome.</p></section>`;
  }

  // ----- Diamantes: troca de PokéMoedas (o mesmo quadro aparece no Market)
  function drawDiamantes(){
    return `<section class="lj-sec"><h3>DIAMANTES<small>A moeda da Loja de Luxo. Ganhe no login diário (dias 7, 14, 21 e 30) ou troque suas PokéMoedas.</small></h3>${Gem.exchange(X.data.coins, X.data.rate, X.busy)}</section>`;
  }

  // ----- Passe Premium
  function drawPasse(){
    const it = item('pass_premium'), ps = Pass.data, LP = ps && LUXO_BY.get(ps.skin_prem);
    return `<section class="lj-sec"><div class="lj-pass">${LP ? `<img src="${LUXO_PNG(LP)}" alt="">` : ''}<div><small>PASSE DE BATALHA PREMIUM</small><b>${it ? esc(it.name) : 'Passe Premium'}</b>
      <ul><li>Trilha Premium com prêmios melhores em todos os 30 níveis</li><li>2 iniciais brilhantes e ${LP ? esc(LP.name) : 'um Pikachu de boné raro'} no nível 30</li>
      <li><b>+25% de XP</b> no passe durante a temporada</li><li><b>+200 PokéMoedas</b> em todo login diário</li><li>Moldura, cor de nome e faixa Premier exclusivas (ficam para sempre)</li><li>1 troca de nome</li></ul>
      ${X.data.premium ? '<span class="lj-own">PREMIUM ATIVO NESTA TEMPORADA</span> <button class="btn" data-go="passe">Abrir o passe</button>' : (it ? buyBtn(it, 'Liberar Premium') : '')}</div></div></section>`;
  }

  function draw(){
    if (!body() || !X.data) return;
    const inner = X.tab === 'visual' ? drawVisual() : X.tab === 'nome' ? drawNome() : X.tab === 'diamantes' ? drawDiamantes() : X.tab === 'passe' ? drawPasse() : drawSkins();
    body().innerHTML = tabs() + inner;
    const c = $('#ljcred'); if (c) c.textContent = X.data.rename_credits;
  }

  async function enter(){
    X.active = true;
    if (!rwOnline()) { body().innerHTML = '<div class="rnote">A Loja precisa do servidor online (Supabase). Entre com o seu perfil na versão publicada.</div>'; return; }
    if (!X.data) body().innerHTML = '<div class="rnote">Abrindo a loja...</div>';
    try { await Promise.all([load(), Pass.data ? null : Pass.check(true)]); draw(); } catch (e) { body().innerHTML = `<div class="rnote">${rwErr(e, '0027')}</div>`; }
  }
  function leave(){ X.active = false; }
  function paint(){}

  // ----- comprar com Diamantes (confirmação em popup; também usado pelo Passe e pelas Promoções)
  async function buy(code, onDone){
    if (!X.data) { try { await load(); } catch (e) { msg(rwErr(e, '0027')); return; } }
    const it = item(code); if (!it) return;
    const L = it.cat === 'skin' && LUXO_BY.get(code.slice(5));
    const art = L ? LUXO_PNG(L) : it.cat === 'ribbon' ? Cosm.ribbonSrc(code.slice(7)) : it.cat === 'pass' && Pass.data ? LUXO_PNG(LUXO_BY.get(Pass.data.skin_prem)) : '';
    const have = X.data.diamonds || 0, falta = it.price - have;
    Pop.open('ljbuy', `<h2 class="rw-h">LOJA DE LUXO</h2><div class="pix-item">${art ? `<img src="${art}" alt="">` : `<span class="lj-bigem">${Gem.ICON}</span>`}<span><b>${esc(it.name)}</b><small>${esc(it.descr)}</small></span></div>
      <div class="lj-cost"><span>Preço <b>${Gem.n(it.price)}</b></span><span>Você tem <b>${Gem.n(have)}</b></span></div>
      ${falta > 0 ? `<div class="rnote">Faltam ${Gem.n(falta)} (${Reward.fmtN(falta * (X.data.rate || 800))} PokéMoedas na troca). Ganhe Diamantes no login diário ou troque PokéMoedas.</div>` : ''}
      <div class="rw-row">${falta > 0 ? '<button class="btn primary" data-gem-go>Conseguir Diamantes</button>' : `<button class="btn primary" data-ok>Comprar por ${Gem.n(it.price)}</button>`}<button class="btn" data-close>Cancelar</button></div>`, 'Comprar');
    Pop.el.addEventListener('click', async e => {
      if (e.target.closest('[data-close]')) { Pop.close(); return; }
      if (e.target.closest('[data-gem-go]')) { Pop.close(true); X.tab = 'diamantes'; if (location.hash.slice(1) === 'loja' && X.active) draw(); else location.hash = 'loja'; return; }
      const ok = e.target.closest('[data-ok]'); if (!ok || X.busy) return;
      X.busy = true; ok.disabled = true;
      try {
        X.data = rwOne(await Rank.rpc('pokehub_shop_buy', { ...rwIds(), p_item: code })); Gem.set(X.data.diamonds); syncMe();
        X.busy = false; Pop.close(true); try { Music.fx('catch'); } catch (er) {}
        msg(it.cat === 'skin' ? `${it.name} é sua! Um ${Safari.nameOf(L.sp)} novo vestindo a skin já está no seu PC.`
          : it.cat === 'rename' ? 'Troca de nome liberada. Use na aba NOME.' : it.cat === 'pass' ? 'Premium liberado! Resgate os prêmios na tela do Passe.' : `${it.name} é seu. Toque em Usar para colocar no perfil.`);
        if (it.cat === 'skin') { try { await Safari.load(); } catch (er) {} }
        try { await Pass.check(true); } catch (er) {}
        if (X.active) { draw(); }
        if (onDone) onDone();
      } catch (er) {
        X.busy = false; Pop.close(true); try { Music.fx('nope'); } catch (e2) {}
        const m = String(er.message || '');
        msg(/sem diamantes/.test(m) ? 'Diamantes insuficientes.' : /ja tem/.test(m) ? 'Você já tem este item.' : /ja premium/.test(m) ? 'O Premium desta temporada já está ativo.' : rwErr(er, '0027'));
        if (onDone) onDone(m);
      }
    });
  }
  document.addEventListener('pokehub-gems', e => {
    const d = e.detail.d; if (X.data && d) { X.data.coins = d.coins; X.data.diamonds = d.diamonds; }
    if (X.active && X.tab === 'diamantes') { draw(); if (e.detail.msg) msg(e.detail.msg); }
  });
  async function equip(slot, k){
    if (X.busy) return; X.busy = true;
    try { X.data = rwOne(await Rank.rpc('pokehub_cosmetic_equip', { ...rwIds(), p_slot: slot, p_code: k || null })); syncMe(); Music.blip(990, .06); X.busy = false; draw(); msg(k ? 'Pronto! Já aparece no seu perfil e no ranking.' : 'Tirado.'); }
    catch (e) { X.busy = false; Music.fx('nope'); draw(); msg(/nao tem/.test(e.message) ? 'Você ainda não tem este item.' : rwErr(e, '0027')); }
  }
  async function rename(nick){
    nick = String(nick || '').trim();
    if (nick.length < 2) { msg('O apelido precisa ter pelo menos 2 letras.'); return; }
    if (X.busy) return; X.busy = true;
    try {
      await Rank.rpc('pokehub_update_profile', { ...rwIds(), p_nickname: nick, p_avatar: Rank.me.avatar });
      Rank.me.nickname = nick; store.set('pokehub-profile', JSON.stringify(Rank.me)); Rank.drawChip();
      await load(); Music.fx('catch'); X.busy = false; draw(); msg(`Agora você é ${nick}!`);
    } catch (e) {
      X.busy = false; Music.fx('nope'); draw(); const m = String(e.message || '');
      msg(/sem troca/.test(m) ? 'Você não tem trocas de nome. Compre uma aqui.' : e.code === '23505' || /duplicate|unique/.test(m) ? 'Esse apelido já está em uso.' : /check|violates/.test(m) ? 'Use só letras, números, espaço, ponto, traço ou _.' : rwErr(e, '0027'));
    }
  }

  // ----- Guarda-roupa: vestir a skin em outro Pokémon da mesma espécie, ou tirar
  function wardrobe(f){
    const L = LUXO_BY.get(f), w = X.data.worn.find(x => x.form === f), base = Safari.nameOf(L.sp);
    const list = Safari.catches.filter(c => c.species === L.sp && !c.shiny);
    Pop.open('ljwear', `<h2 class="rw-h">GUARDA-ROUPA</h2><div class="pix-item"><img src="${LUXO_PNG(L)}" alt=""><span><b>${esc(L.name)}</b><small>Escolha qual ${esc(base)} do PC veste esta skin. Uma skin veste um Pokémon por vez; trocar não custa nada.</small></span></div>
      <div class="lj-wear">${list.length ? list.map(c => `<button type="button" class="${w && w.catch_id === c.id ? 'on' : ''}" data-wc="${c.id}"><img src="${catchSprite(c)}" alt=""><span>${esc(Safari.label(c))}</span><small>Nv. ${c.level || 5}${c.form && c.form !== f ? ' · outra skin' : ''}</small></button>`).join('')
        : `<div class="rnote">Nenhum ${esc(base)} (não brilhante) no seu PC.</div>`}</div>
      <div class="rw-row">${w ? '<button class="btn" data-wc-off>Tirar a skin</button>' : ''}<button class="btn" data-close>Fechar</button></div>`, 'Guarda-roupa');
    Pop.el.addEventListener('click', async e => {
      if (e.target.closest('[data-close]')) { Pop.close(); return; }
      const b = e.target.closest('[data-wc]'), off = e.target.closest('[data-wc-off]'); if (!b && !off) return;
      try {
        X.data = rwOne(await Rank.rpc('pokehub_skin_apply', { ...rwIds(), p_catch: b ? +b.dataset.wc : w.catch_id, p_form: b ? f : null }));
        Music.blip(990, .06); Pop.close(true); try { await Safari.load(); } catch (er) {} draw(); msg(b ? `${L.name}: skin vestida!` : 'Skin guardada.');
      } catch (er) { Music.fx('nope'); Pop.close(true); msg(/brilhante/.test(er.message) ? 'Brilhantes não vestem skins.' : rwErr(er, '0026')); }
    });
  }

  document.addEventListener('click', e => {
    if (!X.active || !e.target.closest('#luxoview')) return;
    const t = e.target.closest('[data-lt]'); if (t) { X.tab = t.dataset.lt; draw(); msg(''); return; }
    const b = e.target.closest('[data-buy]'); if (b) { buy(b.dataset.buy); return; }
    const q = e.target.closest('[data-eq]'); if (q) { equip(q.dataset.eq, q.dataset.k); return; }
    const w = e.target.closest('[data-wear]'); if (w) { wardrobe(w.dataset.wear); return; }
    const g = e.target.closest('[data-go]'); if (g) { location.hash = g.dataset.go; }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-rename]'); if (!f || !X.active) return;
    e.preventDefault(); rename(f.elements.nick.value);
  });
  return { enter, leave, paint, buy, get data(){ return X.data; }, set tab(t){ X.tab = t; } };
})();
const Luxo = Loja;   // nome antigo usado pela navegação e pelo Market
