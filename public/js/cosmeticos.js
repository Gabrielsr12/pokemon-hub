// ---------- v27 (2026-12-17): cosméticos do treinador (moldura do avatar, cor do nome, faixa e cartão)
// Comprados na Loja (Pix) ou ganhos no Passe Premium; o banco guarda o que cada um tem e o que está usando (migração 0026).
// Faixas e cartões: arte do pokesprite (github.com/msikma/pokesprite, MIT), copiada em assets/cosmeticos/.
const Cosm = (() => {
  const FRAMES = { ouro: 'Ouro', pokebola: 'Poké Bola', fogo: 'Fogo', gelo: 'Gelo', arcoiris: 'Arco-íris', passe: 'Passe Premium' };
  const COLORS = { ouro: 'Dourado', fogo: 'Fogo', gelo: 'Gelo', neon: 'Neon', arcoiris: 'Arco-íris', passe: 'Passe Premium' };
  const RIBBONS = { champion: 'Campeão', legend: 'Lenda', 'world-champion': 'Campeão Mundial', 'galar-champion': 'Campeão de Galar', 'master-rank': 'Mestre',
    'tower-master': 'Mestre da Torre', 'best-friends': 'Melhores Amigos', birthday: 'Aniversário', 'gorgeous-royal': 'Realeza', royal: 'Real', classic: 'Clássica',
    smile: 'Sorriso', souvenir: 'Lembrança', premier: 'Premier (Passe)' };
  const CARDS = { space: ['#1b1440', '#3b2a8a'], flame: ['#4a1408', '#b8441a'], wave: ['#0b2a4a', '#1f6fae'], bloom: ['#3a1236', '#a83c7c'],
    snow: ['#1c3346', '#6fa3c8'], heart: ['#4a0f22', '#c24168'], dream: ['#24123f', '#7a4fc4'], steel: ['#1f2630', '#5d6f84'] };
  const ok = (set, c) => c && Object.prototype.hasOwnProperty.call(set, c);
  const ribbonSrc = c => `assets/cosmeticos/faixas/${c}.png`;
  const cardSrc = c => `assets/cosmeticos/cartoes/${c}.png`;
  // avatar com moldura
  const av = (html, frame) => ok(FRAMES, frame) ? `<span class="cfr cf-${frame}">${html}</span>` : html;
  // nome colorido + faixa
  const name = (nick, color, ribbon) => `<span class="cname${ok(COLORS, color) ? ' cn-' + color : ''}">${esc(nick)}</span>${rib(ribbon)}`;
  const rib = c => ok(RIBBONS, c) ? `<img class="crib" src="${ribbonSrc(c)}" alt="Faixa ${esc(RIBBONS[c])}" title="Faixa ${esc(RIBBONS[c])}" loading="lazy" decoding="async">` : '';
  // estilo inline do cartão de treinador (fundo com a arte em mosaico)
  const card = c => ok(CARDS, c) ? `--cc1:${CARDS[c][0]};--cc2:${CARDS[c][1]};--ccimg:url('${cardSrc(c)}')` : '';
  // cosméticos de vários treinadores (ranking): um pedido só para a lista toda
  const cache = new Map();
  async function many(ids){
    const want = [...new Set(ids)].filter(id => id && !cache.has(id));
    if (want.length && Rank.online) {
      try { const rows = await Rank.api(`pokehub_profiles?select=id,frame,name_color,ribbon,card&id=in.(${want.join(',')})`) || []; for (const r of rows) cache.set(r.id, r); }
      catch (e) { for (const id of want) cache.set(id, {}); }
    }
    return id => cache.get(id) || {};
  }
  function set(id, c){ cache.set(id, { id, ...c }); }
  return { FRAMES, COLORS, RIBBONS, CARDS, av, name, rib, card, many, set, ribbonSrc, cardSrc, has: (k, c) => ok({ frame: FRAMES, name_color: COLORS, ribbon: RIBBONS, card: CARDS }[k] || {}, c) };
})();
