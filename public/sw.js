// public/sw.js
// Service Worker for Web Push notifications.
// Registered by lib/usePushSubscription.ts

// Release metadata and redirects must always use the network, including requests
// from already-open tabs. This worker never caches APK files or download pages.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin &&
      (url.pathname === '/download' || url.pathname.startsWith('/api/android/'))) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
  }
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title   = data.title  || 'Future Times Events';
  const options = {
    body:    data.body  || 'You have a new notification.',
    icon:    '/favicon.ico',
    badge:   '/favicon.ico',
    vibrate: [200, 100, 200],
    data:    { url: data.url || '/' },
    actions: [
      { action: 'view', title: 'View' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing tab if open
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      // Otherwise open new tab
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(clients.claim()));
