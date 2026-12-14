// Mostra os avisos que chegam do servidor. Tocar no aviso abre a tela certa do app.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { titulo: event.data ? event.data.text() : 'Atendimentos' }; }
  // Só aceita telas do próprio app (começam com #/).
  const abrir = typeof d.abrir === 'string' && d.abrir.startsWith('#/') ? d.abrir : '#/hoje';
  event.waitUntil(
    self.registration.showNotification(d.titulo || 'Atendimentos', {
      body: d.texto || '',
      tag: d.tag || undefined,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      data: { abrir }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const abrir = (event.notification.data && event.notification.data.abrir) || '#/hoje';
  const url = new URL('./' + abrir, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if ('focus' in c) {
          // O app aberto troca de tela sozinho ao receber este recado.
          c.postMessage({ abrir });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
