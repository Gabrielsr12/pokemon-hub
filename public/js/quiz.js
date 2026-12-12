// pular a pergunta (Próximo antes de responder ou trocar a geração) conta como erro: zera a sequência
function skipRound(){
  if (!G.answer || G.done) return;
  G.done = true;
  if (G.streak > 0) { Rank.submit('quiz', G.streak, true); G.streak = 0; }
}
let roundTok = 0;
async function newRound(){
  if (!S.chunks) return;
  const tok = ++roundTok;
  const g = $('#ggen').value;
  const pool = S.index.filter(r => !r[6].includes('F') && (!g || r[5] === +g));
  const pick = () => pool[Math.floor(Math.random()*pool.length)];
  const ans = pick(); const opts = new Set([ans[0]]);
  while (opts.size < 4 && opts.size < pool.length) opts.add(pick()[0]);
  // enquanto a imagem carrega não dá para responder (as opções da pergunta anterior somem)
  G.answer = ans; G.done = true; $('#gopts').innerHTML = ''; $('#gopen').hidden = true; $('#gameview .scn').textContent = '???';
  const img = $('#gimg'); img.classList.add('sil');
  const src = (await getArt(ans[0])) || S.front[ans[0]];
  if (tok !== roundTok) return;   // outra pergunta foi pedida enquanto esta carregava
  img.src = src; G.done = false;
  $('#gopts').innerHTML = [...opts].sort(() => Math.random()-.5).map(id => `<button data-g="${id}">${esc(S.byId.get(id)[1])}</button>`).join('');
  $('#gnext').textContent = 'Pular'; $('#gnext').title = 'Pular esta pergunta zera a sua sequência';
  drawScore();
}
function drawScore(){ $('#gscore').textContent = `Acertos: ${G.score} · Sequência: ${G.streak}`; const gb = $('#gbest'); if (gb) gb.textContent = `Recorde de sequência: ${(() => { try { return Rank.best('quiz'); } catch (e) { return 0; } })()}`; }
$('#gopts').addEventListener('click', e => {
  const b = e.target.closest('[data-g]'); if (!b || G.done) return; G.done = true;
  const ok = +b.dataset.g === G.answer[0];
  $('#gopts').querySelectorAll('button').forEach(x => { if (+x.dataset.g === G.answer[0]) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
  if (ok) { Market.win('quiz'); Egg.step('quiz'); G.score++; G.streak++; if (G.streak > Rank.best('quiz')) Rank.submit('quiz', G.streak, false); } else { if (G.streak > 0) Rank.submit('quiz', G.streak, true); G.streak = 0; }
  $('#gimg').classList.remove('sil'); $('#gameview .scn').textContent = `${pad(G.answer[2])} ${G.answer[1]}`; $('#gopen').hidden = false;
  $('#gnext').textContent = 'Próximo'; $('#gnext').title = ''; drawScore();
});
$('#gnext').addEventListener('click', () => { skipRound(); newRound(); });
$('#ggen').addEventListener('change', () => { skipRound(); newRound(); });
$('#gopen').addEventListener('click', () => { const id = G.answer[0]; G.answer = null; location.hash = 'p' + id; });


