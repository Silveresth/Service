// ── Service Worker with Workbox ──
importScripts('https://storage.googleapis.com/workbox-cdn/releases/6.4.1/workbox-sw.js');

if (workbox) {
  console.log('[PWA] Workbox loaded successfully.');

  // Force activation and skip waiting
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  // 1. Caching of HTML documents (Network First)
  workbox.routing.registerRoute(
    ({ request }) => request.destination === 'document' || request.mode === 'navigate',
    new workbox.strategies.NetworkFirst({
      cacheName: 'servicemarket-html-cache',
      plugins: [
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 10,
        }),
      ],
    })
  );

  // 2. Caching of CSS and JavaScript assets (Stale While Revalidate)
  workbox.routing.registerRoute(
    ({ request }) => request.destination === 'style' || request.destination === 'script',
    new workbox.strategies.StaleWhileRevalidate({
      cacheName: 'servicemarket-static-cache',
    })
  );

  // 3. Caching of Images (Cache First, with expiry)
  workbox.routing.registerRoute(
    ({ request }) => request.destination === 'image',
    new workbox.strategies.CacheFirst({
      cacheName: 'servicemarket-image-cache',
      plugins: [
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 50,
          maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
        }),
      ],
    })
  );

  // 4. Caching of static fonts
  workbox.routing.registerRoute(
    ({ request }) => request.destination === 'font',
    new workbox.strategies.CacheFirst({
      cacheName: 'servicemarket-font-cache',
      plugins: [
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 10,
          maxAgeSeconds: 365 * 24 * 60 * 60, // 1 Year
        }),
      ],
    })
  );

  // 5. Cache API Requests (Network First for dynamic data, to allow offline consulting)
  // Cache les requêtes GET d'API vers le backend (par exemple /api/services, /api/reservations, /api/categories)
  // Sauf les endpoints sensibles (authentification, paiements, etc.)
  workbox.routing.registerRoute(
    ({ url, request }) => {
      const isGet = request.method === 'GET';
      const isApi = url.pathname.includes('/api/') || url.pathname.includes('/reservations/') || url.pathname.includes('/prestataires/') || url.pathname.includes('/services/');
      const isAuthOrSensitive = url.pathname.includes('/login/') || url.pathname.includes('/register/') || url.pathname.includes('/auth/me/') || url.pathname.includes('/paiement/') || url.pathname.includes('/retraits/');
      return isGet && isApi && !isAuthOrSensitive;
    },
    new workbox.strategies.NetworkFirst({
      cacheName: 'servicemarket-api-cache',
      plugins: [
        new workbox.cacheableResponse.CacheableResponsePlugin({
          statuses: [0, 200],
        }),
        new workbox.expiration.ExpirationPlugin({
          maxEntries: 100,
          maxAgeSeconds: 5 * 60, // Cache de 5 minutes max pour la fraîcheur des données dynamiques
        }),
      ],
    })
  );

  // 6. Background Sync for pending POST/PUT/PATCH operations when internet is restored
  const bgSyncPlugin = new workbox.backgroundSync.BackgroundSyncPlugin('sync-pending-actions', {
    maxRetentionTime: 24 * 60, // Réessayer pendant 24 heures maximum
    onSync: async ({ queue }) => {
      // Déclenché par l'événement sync natif.
      // On envoie un message au client pour réveiller le SyncManager du frontend
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        client.postMessage({ type: 'BACKGROUND_SYNC_TRIGGER' });
      }
    }
  });

  // Associer le plugin de synchro en arrière-plan aux requêtes de modifications
  workbox.routing.registerRoute(
    ({ url, request }) => {
      const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
      const isApi = url.pathname.includes('/api/') || url.pathname.includes('/reservations/') || url.pathname.includes('/messages/') || url.pathname.includes('/evaluations/');
      const isAuthOrSensitive = url.pathname.includes('/login/') || url.pathname.includes('/register/') || url.pathname.includes('/auth/me/');
      return isWrite && isApi && !isAuthOrSensitive;
    },
    new workbox.strategies.NetworkOnly({
      plugins: [bgSyncPlugin],
    })
  );

  // 7. Fallback Offline Page support
  const OFFLINE_URL = '/offline.html';
  workbox.routing.setCatchHandler(async ({ event }) => {
    if (event.request.destination === 'document') {
      return caches.match(OFFLINE_URL) || Response.error();
    }
    return Response.error();
  });

} else {
  console.log('[PWA] Workbox failed to load. Falling back to native cache.');
}

// ── PUSH NOTIFICATIONS (OFFLINE / BACKGROUND) ──
self.addEventListener('push', (event) => {
  let data = { title: 'Service Market', message: 'Nouvelle notification !' };
  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch (e) {
    if (event.data) {
      data = { title: 'Service Market', message: event.data.text() };
    }
  }

  const options = {
    body: data.message,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'Service Market', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
