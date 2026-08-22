// =========================================================================
// BAHO HEALTH HUB - UNIVERSAL ANALYTICS TRACKING (v2.1 Optimized)
// =========================================================================

(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",
    authDomain: "bahohealthzone-6b910.firebaseapp.com",
    projectId: "bahohealthzone-6b910",
    storageBucket: "bahohealthzone-6b910.appspot.com",
    messagingSenderId: "932152774042",
    appId: "1:932152774042:web:8b4bb34584d9b28dffbe23"
  };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function generateId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
  }

  // Visitor ID
  if (!localStorage.getItem('visitorId')) {
    localStorage.setItem('visitorId', generateId());
  }
  const visitorId = localStorage.getItem('visitorId');

  // Device Info
  function getDeviceInfo() {
    const ua = navigator.userAgent;
    let deviceType = 'desktop';
    if (/tablet|ipad|playbook|silk/i.test(ua)) deviceType = 'tablet';
    else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) deviceType = 'mobile';

    let browser = 'Unknown';
    if (/edg/i.test(ua)) browser = 'Edge';
    else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
    else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
    else if (/safari/i.test(ua)) browser = 'Safari';
    else if (/opr\//i.test(ua)) browser = 'Opera';

    return {
      deviceType,
      browser,
      userAgent: ua,
      screen: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language || 'unknown',
      platform: navigator.platform || 'unknown',
    };
  }

  // IP Location
  async function getLocation() {
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (res.ok) {
        const data = await res.json();
        return {
          city: data.city || '',
          region: data.region || '',
          country: data.country_name || '',
          country_code: data.country_code || '',
          latitude: data.latitude || null,
          longitude: data.longitude || null,
          ip: data.ip || '',
          timezone: data.timezone || ''
        };
      }
    } catch (e) {
      console.warn('[Tracking] Location fetch failed:', e);
    }
    return null;
  }

  // Performance
  function getPerformance() {
    if (!window.performance || !performance.getEntriesByType) return null;
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav) {
      return {
        loadTimeMs: Math.round(nav.duration || 0),
        domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd || 0),
      };
    }
    return null;
  }

  // Main Tracking
  async function startTracking() {
    try {
      if (typeof firebase === 'undefined') {
        await loadScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js');
      }
      if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
      const db = firebase.firestore();

      const email = localStorage.getItem('userEmail') || 'guest';
      const deviceInfo = getDeviceInfo();
      const locationInfo = await getLocation();
      const performanceInfo = getPerformance();

      // 1. PAGE VIEW
      db.collection('page_views').add({
        visitorId,
        email,
        page: window.location.pathname,
        title: document.title || '',
        referrer: document.referrer || '',
        deviceType: deviceInfo.deviceType,
        browser: deviceInfo.browser,
        screen: deviceInfo.screen,
        language: deviceInfo.language,
        platform: deviceInfo.platform,
        location: locationInfo || {},
        loadTimeMs: performanceInfo?.loadTimeMs || 0,
        timestamp: new Date()
      }).catch(err => console.warn('[Tracking] Page view error:', err));

      // 2. LINK CLICKS
      document.addEventListener('click', function (e) {
        const link = e.target.closest('a');
        if (link && link.href) {
          db.collection('link_clicks').add({
            email,
            visitorId,
            link: link.href,
            text: (link.textContent || '').trim().substring(0, 100),
            page: window.location.pathname,
            deviceType: deviceInfo.deviceType,
            location: locationInfo || {},
            timestamp: new Date()
          }).catch(err => console.warn('[Tracking] Click error:', err));
        }
      });

      // 3. SESSION TRACKING (Auto duration & real-time sync)
      const sessionId = 'session-' + generateId();
      const sessionRef = db.collection('user_sessions').doc(sessionId);
      const startTimestamp = Date.now();

      await sessionRef.set({
        email,
        visitorId,
        page: window.location.pathname,
        deviceType: deviceInfo.deviceType,
        browser: deviceInfo.browser,
        location: locationInfo || {},
        startTime: new Date(),
        lastActive: new Date(),
        duration: 0 // Default zero
      });

      const updateSession = () => {
        const duration = Math.round((Date.now() - startTimestamp) / 1000);
        sessionRef.update({
          lastActive: new Date(),
          duration: duration
        }).catch(() => {});
      };

      // Update every 20s
      const updateInterval = setInterval(updateSession, 20000);

      // Handle visibility changes (Mobile minimize / Tab switch)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          updateSession();
        }
      });

      window.addEventListener('pagehide', () => {
        clearInterval(updateInterval);
        updateSession();
      });

      // 4. SCROLL DEPTH
      let maxScroll = 0;
      window.addEventListener('scroll', () => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight > 0) {
          const percent = Math.round((scrollTop / docHeight) * 100);
          if (percent > maxScroll) {
            maxScroll = percent;
            if ([25, 50, 75, 100].includes(maxScroll)) {
              db.collection('scroll_events').add({
                visitorId,
                email,
                page: window.location.pathname,
                depth: maxScroll,
                timestamp: new Date()
              }).catch(() => {});
            }
          }
        }
      }, { passive: true });

      // 5. SEARCH QUERIES
      const searchInputs = document.querySelectorAll('input[type="search"], input[placeholder*="search" i], input[placeholder*="shaka" i], input[placeholder*="recherche" i]');
      searchInputs.forEach(input => {
        input.addEventListener('keyup', debounce(function (e) {
          const query = e.target.value.trim();
          if (query.length > 2) {
            db.collection('search_queries').add({
              visitorId,
              email,
              query,
              page: window.location.pathname,
              timestamp: new Date()
            }).catch(() => {});
          }
        }, 500));
      });

    } catch (error) {
      console.warn('[Tracking] Failed to start:', error);
    }
  }

  function debounce(func, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => func.apply(this, args), delay);
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startTracking);
  } else {
    startTracking();
  }
})();
