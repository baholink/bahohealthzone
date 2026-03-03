// =========================================================================
// SERVICE WORKER - Baho Health Zone (v1.1.2 - March 2026)
// =========================================================================

const CACHE_NAME = 'baho-app-v1.1.2';
const OFFLINE_PAGE = '/offline.html'; // ← shyiramo offline.html muri root

// All static assets (pages, icons, manifest, etc.)
const localAssets = [
  '/',                        // index.html
  '/index.html',
  '/auth.html',
  '/education-hub.html',
  '/certificate.html',
  '/library.html',
  '/feed.html',
  '/community.html',
  '/notifications.html',
  '/chats-admin.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/ncp.html',
  '/tools.html',
  '/mentor-dashboard.html',
  '/offline.html'             // ← offline fallback page
];

// Quiz pages (1 → 100)
const quizAssets = [];
for (let i = 1; i <= 100; i++) {
  quizAssets.push(`/quiz/quiz${i}.html`);
}

const STATIC_ASSETS = [...localAssets, ...quizAssets];

// =========================================================================
// INSTALL: Cache all static assets
// =========================================================================
self.addEventListener('install', (event) => {
  console.log('[SW] Installing v1.1.2...');

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Caching static assets...');
        return Promise.allSettled(
          STATIC_ASSETS.map(url => 
            cache.add(url)
              .then(() => console.log(`[SW] Cached: ${url}`))
              .catch(err => console.warn(`[SW] Failed to cache ${url}:`, err))
          )
        );
      })
      .then(() => {
        console.log('[SW] Install complete');
        return self.skipWaiting();
      })
  );
});

// =========================================================================
// ACTIVATE: Clean old caches & claim clients
// =========================================================================
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating v1.1.2...');

  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          }
        })
      ))
      .then(() => {
        console.log('[SW] Activation complete');
        return self.clients.claim();
      })
  );
});

// =========================================================================
// FETCH: Cache-first for static, network-first for dynamic + offline fallback
// =========================================================================
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Skip non-GET requests and external domains we don't control
  if (event.request.method !== 'GET') return;
  if (url.hostname.includes('google') || 
      url.hostname.includes('firestore') || 
      url.hostname.includes('firebase') || 
      url.hostname.includes('gstatic') || 
      url.hostname.includes('googleapis')) {
    return; // Let them go through the network
  }

  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // Cache hit → return cached version immediately (fast)
        if (cachedResponse) {
          console.log('[SW] Cache hit:', event.request.url);
          return cachedResponse;
        }

        // No cache → try network
        return fetch(event.request)
          .then(networkResponse => {
            // Only cache successful GET requests
            if (networkResponse && networkResponse.status === 200 && event.request.method === 'GET') {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME)
                .then(cache => cache.put(event.request, responseClone))
                .catch(err => console.warn('[SW] Cache put failed:', err));
            }
            return networkResponse;
          })
          .catch(() => {
            // Network failed → return offline fallback
            console.log('[SW] Offline fallback for:', event.request.url);
            return caches.match(OFFLINE_PAGE)
              .then(response => response || new Response(
                '<h1>Offline</h1><p>No internet connection. Please check your network.</p>',
                { status: 503, headers: { 'Content-Type': 'text/html' } }
              ));
          });
      })
  );
});

// =========================================================================
// PUSH NOTIFICATIONS
// =========================================================================
self.addEventListener('push', event => {
  let data = {
    title: 'Baho Health Zone',
    body: 'Ubutumwa bushya bwabonetse!',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-72.png'
  };

  try {
    if (event.data) {
      data = event.data.json();
    }
  } catch (e) {
    console.warn('[SW] Invalid push payload:', e);
  }

  const options = {
    body: data.body || data.message,
    icon: data.icon || '/icons/icon-192.png',
    badge: data.badge || '/icons/icon-72.png',
    data: { url: data.url || '/notifications.html' },
    vibrate: [200, 100, 200],
    tag: 'baho-notification'
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// =========================================================================
// NOTIFICATION CLICK → open app or specific page
// =========================================================================
self.addEventListener('notificationclick', event => {
  event.notification.close();

  const urlToOpen = event.notification.data?.url || '/index.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(clientList => {
        for (const client of clientList) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});
