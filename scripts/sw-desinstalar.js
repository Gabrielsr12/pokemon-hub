// Para desfazer a v60 (jogo offline): copie este arquivo para public/sw.js e publique. Na próxima visita de cada
// jogador ele apaga os caches do POKE HUB e se desinstala, e o site volta a funcionar só pela rede.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pokehub-')) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
  })());
});
