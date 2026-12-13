// Mostra os avisos que chegam do servidor e abre o app ao tocar.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { titulo: event.data ? event.data.text() : 'Atendimentos' }; }
  event.waitUntil(
    self.registration.showNotification(d.titulo || 'Atendimentos', {
      body: d.texto || '',
      tag: d.tag || undefined,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      data: { url: './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const c of lista) if ('focus' in c) return c.focus();
      return self.clients.openWindow('./');
    })
  );
});
