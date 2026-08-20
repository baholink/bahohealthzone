// =========================================================================
// BAHO HEALTH HUB - UNIVERSAL ANALYTICS TRACKING
// =========================================================================
// This file tracks:
//   - Page views (with unique visitor ID)
//   - Link clicks
//   - User sessions (start, lastActive, duration)
//
// It is designed to be included on every page via:
//   <script src="tracking.js" defer></script>
// =========================================================================

(function () {
  // ---------- Firebase configuration ----------
  const firebaseConfig = {
    apiKey: "AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",
    authDomain: "bahohealthzone-6b910.firebaseapp.com",
    projectId: "bahohealthzone-6b910",
    storageBucket: "bahohealthzone-6b910.appspot.com",
    messagingSenderId: "932152774042",
    appId: "1:932152774042:web:8b4bb34584d9b28dffbe23"
  };

  // ---------- Helper: load external script ----------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  // ---------- Helper: generate unique ID ----------
  function generateId() {
    if (window.crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'id-' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
  }

  // ---------- Visitor ID (persistent across pages) ----------
  if (!localStorage.getItem('visitorId')) {
    localStorage.setItem('visitorId', generateId());
  }
  const visitorId = localStorage.getItem('visitorId');

  // ---------- Main tracking function ----------
  async function startTracking() {
    try {
      // If Firebase not already loaded, load compat scripts
      if (typeof firebase === 'undefined') {
        await loadScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js');
      }

      // Initialize Firebase only if not already initialized
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      const db = firebase.firestore();

      // ---------- 1. PAGE VIEW ----------
      db.collection('page_views').add({
        visitorId: visitorId,
        page: window.location.pathname,
        referrer: document.referrer || '',
        timestamp: new Date()
      }).catch(err => console.warn('[Tracking] Page view error:', err));

      // ---------- 2. LINK CLICK TRACKING ----------
      document.addEventListener('click', function (e) {
        const link = e.target.closest('a');
        if (link) {
          db.collection('link_clicks').add({
            email: localStorage.getItem('userEmail') || 'guest',
            visitorId: visitorId,
            link: link.href,
            text: link.textContent.trim().substring(0, 100),
            timestamp: new Date()
          }).catch(err => console.warn('[Tracking] Click error:', err));
        }
      });

      // ---------- 3. SESSION TRACKING ----------
      const email = localStorage.getItem('userEmail') || 'guest';
      const sessionId = 'session-' + generateId();
      const sessionRef = db.collection('user_sessions').doc(sessionId);

      // Record session start
      await sessionRef.set({
        email: email,
        visitorId: visitorId,
        page: window.location.pathname,
        startTime: new Date(),
        lastActive: new Date()
      });

      // Update lastActive every 30 seconds while the page is open
      const updateInterval = setInterval(() => {
        sessionRef.update({ lastActive: new Date() }).catch(() => {
          clearInterval(updateInterval);
        });
      }, 30000);

      // When user leaves the page, calculate duration
      window.addEventListener('beforeunload', function () {
        clearInterval(updateInterval);
        const duration = Math.round((Date.now() - sessionRef.startTime?.toMillis?.() || Date.now()) / 1000);
        // Better: use startTime stored as Firestore timestamp; we'll use local variable
        const startTime = new Date(); // placeholder; better store startTime in memory
        // Actually we should keep a local startTimestamp
      });

      // Improved: store start time in local variable
      const startTimestamp = Date.now();
      window.addEventListener('beforeunload', function () {
        clearInterval(updateInterval);
        const duration = Math.round((Date.now() - startTimestamp) / 1000);
        sessionRef.update({
          duration: duration,
          endTime: new Date()
        }).catch(() => {});
      });

    } catch (error) {
      console.warn('[Tracking] Failed to start:', error);
    }
  }

  // ---------- Run tracking on page load ----------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startTracking);
  } else {
    startTracking();
  }
})();
