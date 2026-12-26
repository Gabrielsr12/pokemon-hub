// v100: moeda e recorde vão ao servidor um de cada vez e nesta ordem. A moeda depende do recorde que valia antes do acerto,
// então ela é pedida primeiro. Uma resposta que não chega não segura a fila por mais de 8 s.
let quizQueue = Promise.resolve();
const quizNext = f => { quizQueue = quizQueue.then(() => Promise.race([f(), new Promise(z => setTimeout(z, 8000))])).catch(e => console.warn('quiz', e.message)); };
// quanto vale o próximo acerto
const quizPay = () => G.streak + 1 > Rank.best('quiz') && Market.quizLeft() ? 5 : 1;
// pular a pergunta (Próximo antes de responder ou trocar a geração) conta como erro: zera a sequência
function skipRound(){
  if (!G.answer || G.done) return;
  G.done = true;
  if (G.streak > 0) { const n = G.streak; quizNext(() => Rank.submit('quiz', n, true)); G.streak = 0; }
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
  // v104: a pergunta só aparece com a imagem pronta. Sem internet, tenta a imagem menor e, se nem ela vier, avisa e oferece tentar de novo
  img.style.visibility = 'hidden'; $('#gnext').textContent = 'Carregando...'; $('#gnext').disabled = true; $('#gopts').innerHTML = '<p class="gload" role="status">Carregando a silhueta...</p>';
  const show = src => new Promise(z => { if (!src) return z(false); const t = new Image(), end = ok => { clearTimeout(k); t.onload = t.onerror = null; z(ok && src); }, k = setTimeout(() => end(false), 12000); t.onload = () => end(true); t.onerror = () => end(false); t.src = src; });
  let art = null; try { art = await Promise.race([getArt(ans[0]), new Promise(z => setTimeout(z, 12000))]); } catch (e) { console.warn('quiz', e.message); }
  const src = await show(art) || (S.front[ans[0]] !== art && await show(S.front[ans[0]]));
  if (tok !== roundTok) return;   // outra pergunta foi pedida enquanto esta carregava
  $('#gnext').disabled = false;
  if (!src) { G.answer = null; $('#gopts').innerHTML = '<p class="gload" role="status">A imagem não chegou. Confira a internet e tente de novo. A sua sequência continua valendo.</p>'; $('#gnext').textContent = 'Tentar de novo'; $('#gnext').title = ''; drawScore(); return; }
  img.src = src; img.style.visibility = ''; G.done = false;
  $('#gopts').innerHTML = [...opts].sort(() => Math.random()-.5).map(id => `<button data-g="${id}">${esc(S.byId.get(id)[1])}</button>`).join('');
  $('#gnext').textContent = 'Pular'; $('#gnext').title = 'Pular esta pergunta zera a sua sequência';
  drawScore();
}
function drawScore(){ $('#gscore').textContent = `Acertos: ${G.score} · Sequência: ${G.streak}`; const gb = $('#gbest'); if (gb) gb.textContent = `Recorde de sequência: ${(() => { try { return Rank.best('quiz'); } catch (e) { return 0; } })()}`; const gp = $('#gpay'); if (gp) { const v = quizPay(); gp.textContent = `Próximo acerto: +${v} ${v === 1 ? 'PokéMoeda' : 'PokéMoedas'}`; } }
$('#gopts').addEventListener('click', e => {
  const b = e.target.closest('[data-g]'); if (!b || G.done) return; G.done = true;
  const ok = +b.dataset.g === G.answer[0];
  $('#gopts').querySelectorAll('button').forEach(x => { if (+x.dataset.g === G.answer[0]) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
  if (ok) {
    G.score++; const n = ++G.streak; Egg.step('quiz');
    quizNext(async () => { await Market.win('quiz', n); if (n > Rank.best('quiz')) await Rank.submit('quiz', n, false); drawScore(); });
  } else { const n = G.streak; if (n > 0) quizNext(() => Rank.submit('quiz', n, true)); G.streak = 0; }
  $('#gimg').classList.remove('sil'); $('#gameview .scn').textContent = `${pad(G.answer[2])} ${G.answer[1]}`; $('#gopen').hidden = false;
  $('#gnext').textContent = 'Próximo'; $('#gnext').title = ''; drawScore();
});
$('#gnext').addEventListener('click', () => { skipRound(); newRound(); });
$('#ggen').addEventListener('change', () => { skipRound(); newRound(); });
$('#gopen').addEventListener('click', () => { const id = G.answer[0]; G.answer = null; location.hash = 'p' + id; });


