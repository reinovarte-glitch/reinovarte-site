// App instalável: busca sempre a versão nova na internet e usa a cópia guardada só se falhar.
const CACHE = "reinovarte-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const nome of await caches.keys()) if (nome !== CACHE) await caches.delete(nome);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // Firebase, Cantina e outros servidores passam direto
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const chave = url.origin + url.pathname;
  const rede = fetch(e.request).then(async (resposta) => {
    if (resposta.status === 200) await (await caches.open(CACHE)).put(chave, resposta.clone());
    return resposta;
  });
  if (e.request.destination === "image") {
    // fotos: mostra a guardada na hora e atualiza por trás
    e.respondWith(caches.match(chave).then((guardada) => guardada || rede));
    e.waitUntil(rede.catch(() => {}));
  } else {
    e.respondWith(rede.catch(async () => (await caches.match(chave)) || Response.error()));
  }
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL("conta.html#dir-cantina", self.registration.scope).href;
  e.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const janela = janelas.find((j) => j.url.startsWith(self.registration.scope));
    if (!janela) return self.clients.openWindow(destino);
    await janela.focus();
    return janela.navigate(destino).catch(() => {});
  })());
});
