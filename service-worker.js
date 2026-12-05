// Service Worker - ABSOLUTE FIX (v6.0.0)
const CACHE_NAME = 'baho-app-v6.2.50';
const OFFLINE_PAGE = '/404.html';

// 1. INSTALL
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

// 2. ACTIVATE (Siba za cache zose zari zirimo amakosa)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

// 3. FETCH INTERCEPTOR
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Kurenga kuri Firebase, Google, na External APIs
  if (
    url.hostname.includes('firebase') ||
    url.hostname.includes('google') ||
    url.hostname.includes('gstatic') ||
    url.hostname.includes('cdnjs')
  ) {
    return;
  }

  event.respondWith(
    (async () => {
      // Step A: Reba niba iri muri Cache
      const cached = await caches.match(event.request);
      if (cached) return cached;

      try {
        // FIX: Koresha URL (string) aho gukoresha event.request object!
        // Ibi bituma Chrome yakira 'redirect: follow' ku paji zose.
        const cleanFetchRequest = new Request(event.request.url, {
          method: 'GET',
          headers: event.request.headers,
          redirect: 'follow'
        });

        const response = await fetch(cleanFetchRequest);

        // Niba Cloudflare yahinduye URL (nka gukura .html), sukura response
        let finalResponse = response;
        if (response.redirected) {
          const body = await response.blob();
          finalResponse = new Response(body, {
            status: 200,
            statusText: 'OK',
            headers: response.headers
          });
        }

        // Bika mu bubiko niba ize neza
        if (finalResponse.status === 200) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, finalResponse.clone());
        }

        return finalResponse;
      } catch (err) {
        const offlineMatch = await caches.match(event.request);
        return offlineMatch || (await caches.match(OFFLINE_PAGE));
      }
    })()
  );
});
