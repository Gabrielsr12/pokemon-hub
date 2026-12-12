// ---------- PokéLuxo: troca um Pokémon do PC + PokéMoedas pela versão com roupa (migração 0018)
// Sprites das roupas, só 2D: Showdown gen5ani (pixel art animada) → Showdown gen5 (pixel art parada) → PokeAPI pokemon/<spr>.png.
// Os preços valem no servidor (pokehub_luxo_item); aqui só mostram e servem para o modo sem servidor.
const LUXO_GROUPS = [
  { g: 'cos', name: 'PIKACHU COSPLAY', desc: 'As fantasias de concurso do Pikachu.' },
  { g: 'cap', name: 'PIKACHU DE BONE', desc: 'Pikachu com os bonés de cada jornada.' },
  { g: 'fur', name: 'FURFROU NO SALAO', desc: 'Furfrou com tosa e figurino de luxo.' }];
const LUXO = [
  { f: 'rock-star', sp: 25, spr: '10080', g: 'cos', price: 6000, name: 'Pikachu Roqueira', desc: 'Jaqueta de couro e topete de estrela do rock.' },
  { f: 'belle', sp: 25, spr: '10081', g: 'cos', price: 6000, name: 'Pikachu Bela', desc: 'Vestido azul e laço de gala.' },
  { f: 'pop-star', sp: 25, spr: '10082', g: 'cos', price: 6000, name: 'Pikachu Pop Star', desc: 'Saia rosa, laço e muito brilho.' },
  { f: 'phd', sp: 25, spr: '10083', g: 'cos', price: 6000, name: 'Pikachu Ph.D.', desc: 'Óculos e chapéu de formatura.' },
  { f: 'libre', sp: 25, spr: '10084', g: 'cos', price: 6000, name: 'Pikachu Libre', desc: 'Máscara e capa de luta livre.' },
  { f: 'cosplay', sp: 25, spr: '10085', g: 'cos', price: 6000, name: 'Pikachu Cosplay', desc: 'O vestido de concurso original.' },
  { f: 'original-cap', sp: 25, spr: '10094', g: 'cap', price: 10000, name: 'Pikachu Boné Original', desc: 'O boné da primeira jornada.' },
  { f: 'hoenn-cap', sp: 25, spr: '10095', g: 'cap', price: 10000, name: 'Pikachu Boné de Hoenn', desc: 'Boné vermelho e preto de Hoenn.' },
  { f: 'sinnoh-cap', sp: 25, spr: '10096', g: 'cap', price: 10000, name: 'Pikachu Boné de Sinnoh', desc: 'Boné azul e branco de Sinnoh.' },
  { f: 'unova-cap', sp: 25, spr: '10097', g: 'cap', price: 10000, name: 'Pikachu Boné de Unova', desc: 'Boné vermelho de Unova.' },
  { f: 'kalos-cap', sp: 25, spr: '10098', g: 'cap', price: 10000, name: 'Pikachu Boné de Kalos', desc: 'Boné vermelho e azul de Kalos.' },
  { f: 'alola-cap', sp: 25, spr: '10099', g: 'cap', price: 10000, name: 'Pikachu Boné de Alola', desc: 'Boné listrado de Alola.' },
  { f: 'partner-cap', sp: 25, spr: '10148', g: 'cap', price: 10000, name: 'Pikachu Boné Parceiro', desc: 'O boné de "Eu escolho você!".' },
  { f: 'world-cap', sp: 25, spr: '10160', g: 'cap', price: 15000, name: 'Pikachu Boné Mundial', desc: 'O boné do campeão mundial. O mais raro da loja.' },
  { f: 'heart', sp: 676, spr: '676-heart', g: 'fur', price: 4000, name: 'Furfrou Coração', desc: 'Tosa em forma de coração.' },
  { f: 'star', sp: 676, spr: '676-star', g: 'fur', price: 4000, name: 'Furfrou Estrela', desc: 'Tosa de estrela.' },
  { f: 'diamond', sp: 676, spr: '676-diamond', g: 'fur', price: 4000, name: 'Furfrou Diamante', desc: 'Tosa de diamante.' },
  { f: 'debutante', sp: 676, spr: '676-debutante', g: 'fur', price: 4000, name: 'Furfrou Debutante', desc: 'Laços e cachos de baile.' },
  { f: 'matron', sp: 676, spr: '676-matron', g: 'fur', price: 4000, name: 'Furfrou Madame', desc: 'Penteado de madame.' },
  { f: 'dandy', sp: 676, spr: '676-dandy', g: 'fur', price: 4000, name: 'Furfrou Dândi', desc: 'Bigode e cartola de cavalheiro.' },
  { f: 'la-reine', sp: 676, spr: '676-la-reine', g: 'fur', price: 4000, name: 'Furfrou La Reine', desc: 'Estilo de rainha.' },
  { f: 'kabuki', sp: 676, spr: '676-kabuki', g: 'fur', price: 4000, name: 'Furfrou Kabuki', desc: 'Pintura de teatro kabuki.' },
  { f: 'pharaoh', sp: 676, spr: '676-pharaoh', g: 'fur', price: 4000, name: 'Furfrou Faraó', desc: 'Figurino de faraó.' }];
const LUXO_BY = new Map(LUXO.map(x => [x.f, x]));
const LUXO_PNG = x => 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/' + x.spr + '.png';
// nome no Showdown: pikachu-rockstar, pikachu-original (boné), furfrou-lareine...
const LUXO_SD = x => (x.sp === 25 ? 'pikachu-' : 'furfrou-') + x.f.replace(/-cap$/, '').replace(/-/g, '');
const LUXO_GIF = x => 'https://play.pokemonshowdown.com/sprites/gen5ani/' + LUXO_SD(x) + '.gif';
const LUXO_PIX = x => 'https://play.pokemonshowdown.com/sprites/gen5/' + LUXO_SD(x) + '.png';
// sprite de um Pokémon do PC (com roupa, brilhante ou normal)
function catchSprite(c){
  const L = c && c.form && LUXO_BY.get(c.form);
  if (L) return LUXO_PNG(L);
  return (c.shiny && S.shiny[c.species]) || S.front[c.species] || '';
}
const luxoName = c => { const L = c && c.form && LUXO_BY.get(c.form); return L ? L.name : null; };

const Luxo = (() => {
  const X = { active: false, busy: false, sel: null, pick: null, armed: 0 };
  const online = () => !!(Rank.online && Rank.me && Rank.me.secret);
  const one = x => Array.isArray(x) ? x[0] : x;
  const fmtN = n => Number(n).toLocaleString('pt-BR');
  const msg = t => { $('#lxmsg').textContent = t; };
  // Pokémon do PC que podem vestir a roupa: mesma espécie, sem roupa e não brilhante
  const fits = L => Safari.catches.filter(c => c.species === L.sp && !c.form && !c.shiny);
  const spImg = (L, cls) => SPR.img(LUXO_GIF(L), { alt2: LUXO_PIX(L), fb: `<img class="spr" src="${LUXO_PNG(L)}" alt="">`, cls: 'lx-spr' + (cls ? ' ' + cls : ''), alt: L.name, lazy: true });

  function draw(){
    const coins = Market.coins;
    $('#lxshop').innerHTML = LUXO_GROUPS.map(G => `<section class="lx-group"><h3>${G.name}</h3><p>${G.desc}</p><div class="lx-shelf">${LUXO.filter(L => L.g === G.g).map(L => {
      const n = fits(L).length, have = Safari.catches.filter(c => c.form === L.f).length, base = Safari.nameOf(L.sp);
      return `<div class="lx-item${X.sel === L.f ? ' on' : ''}" data-f="${L.f}">
        <div class="lx-pic">${spImg(L)}${have ? `<span class="lx-have">NO PC: ${have}</span>` : ''}</div>
        <h4>${esc(L.name)}</h4><p>${esc(L.desc)}</p>
        <div class="mk-price"><i class="coin" aria-hidden="true"></i>${fmtN(L.price)} <small>+ 1 ${esc(base.toUpperCase())}</small></div>
        <div class="mk-own">${n ? `VOCE TEM ${n} ${esc(base.toUpperCase())} PARA TROCAR` : `PRECISA DE UM ${esc(base.toUpperCase())} NO PC`}</div>
        <button class="btn primary lx-go" data-go="${L.f}" ${!n || X.busy ? 'disabled' : ''}>${n ? 'Trocar' : 'Sem ' + esc(base)}</button>
      </div>`; }).join('')}</div></section>`).join('');
    drawTrade();
  }
  function drawTrade(){
    const box = $('#lxtrade'), L = X.sel && LUXO_BY.get(X.sel);
    if (!L) { box.hidden = true; box.innerHTML = ''; return; }
    const list = fits(L), coins = Market.coins ?? 0, base = Safari.nameOf(L.sp);
    if (!list.some(c => c.id === X.pick)) X.pick = list[0] ? list[0].id : null;
    const c = list.find(k => k.id === X.pick), poor = coins < L.price;
    box.hidden = false;
    box.innerHTML = `<div class="lx-card" role="dialog" aria-label="Trocar por ${esc(L.name)}">
      <button class="icon lx-x" data-lx="close" aria-label="Fechar">✕</button>
      <h3>TROCAR POR ${esc(pixTxt(L.name.toUpperCase()))}</h3>
      <div class="lx-swap"><div class="lx-from">${c ? `<img src="${catchSprite(c)}" alt="${esc(Safari.label(c))}"><span>${esc(Safari.label(c))}</span>` : ''}</div>
        <div class="lx-arrow" aria-hidden="true">+ <i class="coin"></i> ${fmtN(L.price)} →</div>
        <div class="lx-to">${spImg(L)}<span>${esc(L.name)}</span></div></div>
      <p class="lx-hint">Escolha qual ${esc(base)} do PC vai vestir a roupa. Ele continua sendo seu, com o mesmo apelido, amizade e lugar no time. Brilhantes não entram na troca.</p>
      <div class="lx-pick" role="listbox" aria-label="${esc(base)} do PC">${list.map(k => `<button role="option" data-c="${k.id}" aria-selected="${k.id === X.pick}" title="${esc(Safari.label(k))}"><img src="${catchSprite(k)}" alt=""><span>${esc(Safari.label(k))}</span><small>♥ ${k.friendship || 0}</small></button>`).join('')}</div>
      <button class="btn primary lx-ok" data-lx="ok" ${!c || poor || X.busy ? 'disabled' : ''}>${poor ? `Faltam ${fmtN(L.price - coins)} PokéMoedas` : `Trocar por <i class="coin" aria-hidden="true"></i>${fmtN(L.price)}`}</button>
    </div>`;
  }

  async function trade(){
    const L = LUXO_BY.get(X.sel), c = Safari.catches.find(k => k.id === X.pick);
    if (!L || !c || X.busy) return;
    const ok = $('#lxtrade [data-lx="ok"]');
    if (!ok.classList.contains('armed')) { ok.classList.add('armed'); ok.textContent = `Toque de novo: ${Safari.label(c)} vira ${L.name}`; clearTimeout(X.armed); X.armed = setTimeout(() => { if (ok.isConnected) drawTrade(); }, 3500); return; }
    clearTimeout(X.armed);
    X.busy = true; draw(); msg('Registrando a troca...');
    try {
      if (online()) { const r = one(await Rank.rpc('pokehub_luxo_trade', { p_profile: Rank.me.id, p_secret: Rank.me.secret, p_catch: c.id, p_form: L.f })); Market.setCoins(r.coins); }
      else { Market.spend(L.price); }
      const before = Safari.label(c);
      Safari.setForm(c.id, L.f, online());
      await show(c, L, before);
      X.busy = false; X.sel = null; X.pick = null; draw();
      msg(`Pronto! ${before} agora é ${L.name}. Ele já está no PC com a roupa nova.`);
    } catch (e) {
      X.busy = false; Music.fx('nope');
      const m = String(e.message || '');
      if (/moedas insuficientes/.test(m)) { msg('PokéMoedas insuficientes para esta roupa.'); Market.load(); }
      else if (/brilhante/.test(m)) msg('Brilhantes não podem ser trocados.');
      else if (/ja tem roupa/.test(m)) msg('Esse Pokémon já está com uma roupa.');
      else if (/nao encontrado|especie errada/.test(m)) { msg('Esse Pokémon não está mais no seu PC.'); Safari.load(); }
      else if (/function|does not exist|schema cache/i.test(m)) msg('A PokéLuxo ainda não foi ligada no servidor (falta rodar a migração 0018). Nada foi cobrado.');
      else msg('Sem conexão com o servidor. Nada foi cobrado. Tente de novo.');
      draw();
    }
  }
  // animação: o Pokémon do PC brilha e sai vestido
  async function show(c, L, before){
    const box = $('#lxtrade .lx-from'), img = box && box.querySelector('img');
    Music.fx('shiny');
    if (img && !reduced){
      await img.animate([{ filter: 'brightness(1)', transform: 'scale(1)' }, { filter: 'brightness(0) invert(1)', transform: 'scale(1.15)' }], { duration: 450, fill: 'forwards' }).finished;
      img.src = LUXO_PNG(L);
      await new Promise(r => { if (img.complete) r(); else img.onload = img.onerror = r; });
      await img.animate([{ filter: 'brightness(0) invert(1)', transform: 'scale(1.15)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], { duration: 500, fill: 'forwards' }).finished;
    }
    Music.fx('catch'); Market.toast(0, `${L.name.toUpperCase()}!`);
    await new Promise(r => setTimeout(r, reduced ? 200 : 900));
  }

  $('#lxshop').addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b || b.disabled) return;
    X.sel = b.dataset.go; X.pick = null; Music.blip(880, .05); draw();
    const L = LUXO_BY.get(X.sel); msg(`${L.name}: ${fmtN(L.price)} PokéMoedas + 1 ${Safari.nameOf(L.sp)} do PC.`);
    $('#lxtrade').scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  });
  $('#lxtrade').addEventListener('click', e => {
    const p = e.target.closest('[data-c]'); if (p) { X.pick = +p.dataset.c; Music.blip(660, .04); drawTrade(); return; }
    const b = e.target.closest('[data-lx]'); if (!b || b.disabled) return;
    if (b.dataset.lx === 'close') { X.sel = null; draw(); msg('Escolha uma roupa.'); return; }
    if (b.dataset.lx === 'ok') trade();
  });
  document.addEventListener('keydown', e => { if (X.active && e.key === 'Escape' && X.sel && !X.busy) { X.sel = null; draw(); } });

  async function enter(){
    X.active = true; X.sel = null; draw();
    msg('Bem-vindo à PokéLuxo! Troque um Pokémon do PC + PokéMoedas pela versão com roupa.');
    if (Rank.me) await Promise.all([Safari.load(), Market.load()]);
    if (X.active) draw();
  }
  function leave(){ X.active = false; }
  function paint(){ if (X.active && !X.busy) draw(); }
  return { enter, leave, paint };
})();
