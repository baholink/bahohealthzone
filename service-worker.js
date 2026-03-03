const CACHE_NAME = 'baho-app-v1.2.2';

const localAssets = [
  'index.html',
  'auth.html',
  'education-hub.html',
  'certificate.html',
  'library.html',
  'feed.html',
  'community.html',
  'notifications.html',
  'chats-admin.html',
  'manifest.json',
  'icons/icon-192.png',
  'ncp.html',
  'tools.html',
  'mentor-dashboard.html'
];

// Kwinjiza ama-Quiz
const quizAssets = [];
for (let i = 1; i <= 100; i++) {
  quizAssets.push(`quiz/quiz${i}.html`);
}

const allStaticAssets = [...localAssets, ...quizAssets];

// INSTALL
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        allStaticAssets.map(asset => 
          cache.add(asset).catch(() => console.warn(`Skipped: ${asset}`))
        )
      );
    })
  );
  self.skipWaiting();
});

// ACTIVATE
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map(key => key !== CACHE_NAME ? caches.delete(key) : null)
    ))
  );
  return self.clients.claim();
});

// PUSH NOTIFICATIONS
self.addEventListener('push', (event) => {
  let data = { title: 'Baho-H-Zone', message: 'Ubutumwa bushya!' };
  try {
    data = event.data ? event.data.json() : data;
  } catch (e) {
    data.message = event.data.text();
  }
  const options = {
    body: data.message,
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-72.png',
    data: { url: data.url || 'notifications.html' }
  };
  event.waitUntil(self.registration.showNotification(data.title, options));
});

// FETCH LOGIC (KUKOSORA TYPEERROR)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Irinde ibya Firebase/Google/Placeholder
  if (url.hostname.includes('google') || url.hostname.includes('firestore') || url.hostname.includes('placeholder')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // 1. Niba ihari muri cache, ihite ihabwa umukoresha (Fast)
      if (cachedResponse) return cachedResponse;

      // 2. Niba idahari, ifate kuri Network
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && event.request.method === 'GET') {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        }
        return networkResponse;
      }).catch(() => {
        // HANO NIHO HAKOSOWE: Garura Response y'ubusa aho kugarura 'undefined'
        return new Response('Offline: Resource not available', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: new Headers({ 'Content-Type': 'text/plain' })
        });
      });
    })
  );
});
