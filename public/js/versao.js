// ---------- versão do jogo: some 1 a cada atualização entregue (com ou sem migração nova).
// v1 a v24 = as 24 migrações em supabase/migrations; v25 = limpeza + logo novo (2026-12-14); v26 = login diário, passe e promoções.
// Correção pequena no mesmo pacote: v25.1, v25.2... O histórico completo fica em CHANGELOG.md.
const VERSAO = { n: '26', data: '2026-12-17', nome: 'Login diário, Passe de Batalha e Promoções' };
document.querySelectorAll('[data-versao]').forEach(el => { el.textContent = 'v' + VERSAO.n; el.title = `POKE HUB v${VERSAO.n} · ${VERSAO.nome} (${VERSAO.data})`; });
