// ---------- versão do jogo: some 1 a cada atualização entregue (com ou sem migração nova).
// v1 a v24 = as 24 migrações em supabase/migrations; v25 = limpeza + logo novo (2026-12-14); v26 = login diário, passe e promoções; v27 = loja e cosméticos; v28 = Diamantes no lugar do dinheiro; v29 = fontes pequenas legíveis; v30 = fonte Nunito em todo o texto; v31 = pedras, MTs/MOs, Mega e Dynamax; v32 = personagens LPC no mapa; v33 = Pesca no Lago; v34 = Parceiro que te segue; v35 = Fotógrafo do Bosque; v36 = Equipe Eclipse; v37 = Treinadores online; v38 = vitrine alinhada no Market e na Loja; v39 = fotos de perfil do jogador; v40 = Concurso Pokémon.
// Correção pequena no mesmo pacote: v25.1, v25.2... O histórico completo fica em CHANGELOG.md.
const VERSAO = { n: '40', data: '2026-12-19', nome: 'Concurso Pokémon' };
document.querySelectorAll('[data-versao]').forEach(el => { el.textContent = 'v' + VERSAO.n; el.title = `POKE HUB v${VERSAO.n} · ${VERSAO.nome} (${VERSAO.data})`; });
