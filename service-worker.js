// =========================================================================
// SERVICE WORKER - Baho Health Zone (v1.1.3 - March 2026)
// =========================================================================

const CACHE_NAME = 'baho-app-v1.1.3';
const OFFLINE_PAGE = '/offline.html'; // ← shyiramo offline.html muri root

// Static assets (pages, icons, manifest, etc.)
const STATIC_ASSETS = [
  '/',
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
  '/offline.html'
];

// Quiz pages (quiz1.html → quiz100.html)
for (let i = 1; i <= 100; i++) {
  STATIC_ASSETS.push(`/quiz/quiz${i}.html`);
}

// =========================================================================
// INSTALL: Cache all static assets
// =========================================================================
self.addEventListener('install', event => {
  console.log('[SW v1.1.3] Installing...');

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
self.addEventListener('activate', event => {
  console.log('[SW v1.1.3] Activating...');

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
// FETCH: Intelligent caching strategy
// =========================================================================
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Skip non-GET requests
  if (event.request.method !== 'GET') return;

  // Skip external APIs (Firebase, Google, etc.) - always network
  if (url.hostname.includes('firebase') || 
      url.hostname.includes('google') || 
      url.hostname.includes('gstatic') || 
      url.hostname.includes('googleapis') ||
      url.hostname.includes('cdnjs.cloudflare.com')) {
    return; // Network only
  }

  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // 1. Cache hit → return immediately (fast offline/static)
        if (cachedResponse) {
          console.log('[SW Cache Hit]', event.request.url);
          return cachedResponse;
        }

        // 2. No cache → try network
        return fetch(event.request)
          .then(networkResponse => {
            // Cache successful responses (only GET, 200)
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME)
                .then(cache => cache.put(event.request, responseClone))
                .catch(err => console.warn('[SW] Cache put failed:', err));
            }
            return networkResponse;
          })
          .catch(() => {
            // Network failed → return offline fallback page
            console.log('[SW Offline Fallback]', event.request.url);
            return caches.match(OFFLINE_PAGE)
              .then(response => {
                return response || new Response(
                  '<h1>Offline</h1><p>No internet connection. Please connect and try again.</p>',
                  { 
                    status: 503,
                    statusText: 'Service Unavailable',
                    headers: { 'Content-Type': 'text/html' }
                  }
                );
              });
          });
      })
  );
});

// =========================================================================
// PUSH NOTIFICATIONS (improved)
// =========================================================================
self.addEventListener('push', event => {
  let payload = {
    title: 'Baho Health Zone',
    body: 'Ubutumwa bushya bwabonetse!',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-72.png',
    vibrate: [200, 100, 200]
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    vibrate: payload.vibrate,
    data: { url: payload.url || '/notifications.html' },
    tag: 'baho-notification-' + Date.now(), // unique tag to avoid stacking
    renotify: true
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

// =========================================================================
// NOTIFICATION CLICK → open specific page or app
// =========================================================================
self.addEventListener('notificationclick', event => {
  event.notification.close();

  const urlToOpen = event.notification.data?.url || '/index.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(clientList => {
        // Focus existing tab if open
        for (const client of clientList) {
          if (client.url.includes(urlToOpen) && 'focus' in client) {
            return client.focus();
          }
        }
        // Otherwise open new window/tab
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// =========================================================================
// BACKGROUND SYNC (for offline messages/posts)
// =========================================================================
self.addEventListener('sync', event => {
  if (event.tag === 'sync-offline-messages') {
    event.waitUntil(syncOfflineMessages());
  }
});

async function syncOfflineMessages() {
  // Implement if you have IndexedDB offline queue
  // For now: placeholder
  console.log('[SW] Background sync triggered - offline messages');
  // Example: send queued messages to Firestore
}
