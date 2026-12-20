// ---------- v60 (2026-12-20): service worker do POKE HUB (jogo offline e "Instalar app").
// O build (scripts/build-bundle.mjs) troca a lista PRE abaixo pelos arquivos de verdade (com o código do pacote no nome)
// e a VERSAO pelo código do pacote, para que cada versão nova do site troque o cache sozinha.
// Regras (seguindo as boas práticas do Workbox: guardar pouco na instalação e o resto conforme o uso):
//   * página (index.html): rede primeiro; sem internet, a cópia guardada;
//   * pacote js/css com código no nome, fontes e vendor: cache primeiro (o nome muda quando o conteúdo muda);
//   * data/*.json e assets/*: usa a cópia guardada na hora e atualiza por trás;
//   * Supabase, vídeos, pedidos com Range e respostas opacas (sem CORS): nunca guardados.
const VERSAO = 'dev';
const PRE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/intro.css', 'css/loading.css', 'css/fontes.css', 'js/intro.js',
  'data/index.json', 'data/front.json', 'data/dict.json', 'data/species.json', 'data/chunks.json', 'assets/marca/logo.webp', 'assets/marca/icone-192.png'];
const CASCA = 'pokehub-casca-' + VERSAO, DADOS = 'pokehub-dados', IMGS = 'pokehub-imagens', LIMITE_IMGS = 400;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CASCA).then(c => c.addAll(PRE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pokehub-casca-') && k !== CASCA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const guardavel = r => r && r.ok && (r.type === 'basic' || r.type === 'cors');
async function poda(nome, max){
  const c = await caches.open(nome), ks = await c.keys();
  for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]);
}
async function redePrimeiro(req){
  const c = await caches.open(CASCA);
  try { const r = await fetch(req); if (guardavel(r)) c.put('index.html', r.clone()); return r; }
  catch (e) { return (await c.match('index.html')) || (await c.match('./')) || Response.error(); }
}
async function cachePrimeiro(req, nome){
  const hit = await caches.match(req); if (hit) return hit;
  const r = await fetch(req); if (guardavel(r)) (await caches.open(nome)).put(req, r.clone()); return r;
}
async function guardadoEAtualiza(req, nome, max){
  const c = await caches.open(nome), hit = await caches.match(req);
  const net = fetch(req).then(async r => { if (guardavel(r)) { await c.put(req, r.clone()); if (max) poda(nome, max); } return r; }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;                       // Supabase, sprites de fora etc.: direto da rede
  const p = u.pathname;
  if (req.mode === 'navigate') { e.respondWith(redePrimeiro(req)); return; }
  if (/\.(mp4|webm)$/.test(p)) return;
  if (/^\/(js\/app\.|css\/app\.|assets\/fontes\/|vendor\/)/.test(p)) { e.respondWith(cachePrimeiro(req, CASCA)); return; }
  if (p.startsWith('/data/')) { e.respondWith(guardadoEAtualiza(req, DADOS)); return; }
  if (p.startsWith('/assets/')) { e.respondWith(guardadoEAtualiza(req, IMGS, LIMITE_IMGS)); return; }
  if (/^\/(js|css)\/|^\/config\.js$|^\/manifest\.webmanifest$/.test(p)) { e.respondWith(guardadoEAtualiza(req, CASCA)); return; }
});
