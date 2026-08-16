// =========================================================================
// SERVICE WORKER - Baho Health Zone (v1.2.2 - August 2026)
// =========================================================================
// Features:
// - Static assets pre-caching (pages, icons, manifest)
// - Quiz pages (1-100) auto-cached
// - Offline fallback to offline.html
// - Dynamic caching for runtime requests
// - Network-first for Firebase/Google APIs
// - Push notifications with custom payload
// - Notification click → open specific page
// - Background sync placeholder for offline actions
// - Cache cleanup on activate

const CACHE_NAME = 'baho-app-v1.2.2';
const OFFLINE_PAGE = '/offline.html';

// =========================================================================
// STATIC ASSETS TO CACHE ON INSTALL
// =========================================================================
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/auth.html',
  '/dashboard.html',
  '/profile.html',
  '/donate.html',
  '/contact.html',
  '/aboutus.html',
  '/terms.html',
  '/privacy.html',
  '/notifications.html',
  '/feed.html',
  '/community.html',
  '/education-hub.html',
  '/health-hub.html',
  '/jobs.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/offline.html'
];

// Auto-add quiz pages (quiz1.html → quiz100.html)
for (let i = 1; i <= 100; i++) {
  STATIC_ASSETS.push(`/quiz/quiz${i}.html`);
}

// =========================================================================
// INSTALL: Pre-cache all static assets
// =========================================================================
self.addEventListener('install', event => {
  console.log(`[SW ${CACHE_NAME}] Installing...`);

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
  console.log(`[SW ${CACHE_NAME}] Activating...`);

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
// FETCH: Smart caching strategy
// =========================================================================
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Skip non-GET requests & dev tools
  if (event.request.method !== 'GET' || url.hostname.includes('localhost')) {
    return;
  }

  // Bypass network for Firebase/Google APIs (always fresh)
  if (url.hostname.includes('firebase') || 
      url.hostname.includes('google') || 
      url.hostname.includes('gstatic') || 
      url.hostname.includes('googleapis') ||
      url.hostname.includes('cdnjs.cloudflare.com')) {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // 1. Cache hit → return fast (offline/static)
        if (cachedResponse) {
          console.log('[SW Cache Hit]', event.request.url);
          return cachedResponse;
        }

        // 2. No cache → network first
        return fetch(event.request)
          .then(networkResponse => {
            // Cache successful responses (only 200 OK, GET)
            if (networkResponse && networkResponse.status === 200 && networkResponse.type !== 'opaque') {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME)
                .then(cache => cache.put(event.request, responseClone))
                .catch(err => console.warn('[SW] Cache put failed:', err));
            }
            return networkResponse;
          })
          .catch(() => {
            // Network failed → fallback to offline page
            console.log('[SW Offline Fallback]', event.request.url);
            return caches.match(OFFLINE_PAGE)
              .then(response => response || new Response(
                '<h1>Offline</h1><p>No internet. Please connect and try again.</p>',
                { 
                  status: 503,
                  statusText: 'Service Unavailable',
                  headers: { 'Content-Type': 'text/html' }
                }
              ));
          });
      })
  );
});

// =========================================================================
// PUSH NOTIFICATIONS
// =========================================================================
self.addEventListener('push', event => {
  let payload = {
    title: 'Baho Health Zone',
    body: 'Ubutumwa bushya bwabonetse! (New notification)',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    vibrate: [200, 100, 200, 100, 200],
    data: { url: '/notifications.html' }
  };

  if (event.data) {
    try {
      const json = event.data.json();
      payload = { ...payload, ...json };
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    vibrate: payload.vibrate,
    data: payload.data,
    tag: 'baho-notification-' + Date.now(),
    renotify: true
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

// =========================================================================
// NOTIFICATION CLICK → open specific page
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
        // Open new window/tab
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// =========================================================================
// BACKGROUND SYNC (placeholder for offline actions)
// =========================================================================
self.addEventListener('sync', event => {
  if (event.tag === 'sync-offline-actions') {
    event.waitUntil(syncOfflineActions());
  }
});

async function syncOfflineActions() {
  // Placeholder: later integrate IndexedDB queue for offline posts/messages/donations
  console.log('[SW] Background sync triggered - processing offline actions');
  // Example: send queued data to Firestore
}
