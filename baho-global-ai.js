/* Baho Global AI launcher
 * Include once on any page: <script src="/baho-global-ai.js" defer></script>
 * It loads the shared Baho AI widget and adds one floating launcher when a page
 * does not already have an .ai-float-btn. Existing launchers are reused.
 */
(function (window, document) {
  'use strict';
  if (window.__BAHO_GLOBAL_AI__) return;
  window.__BAHO_GLOBAL_AI__ = true;

  var WIDGET_SRC = '/baho-ai-widget.js';
  var BUTTON_ID = 'baho-global-ai-launcher';
  var widgetPromise = null;

  function language() {
    try {
      var value = localStorage.getItem('baho_lang') || localStorage.getItem('preferredLang') || 'rw';
      return /^(rw|en|fr)$/i.test(value) ? value.toLowerCase() : 'rw';
    } catch (_) { return 'rw'; }
  }

  function loadWidget() {
    if (window.BahoAI && typeof window.BahoAI.open === 'function') return Promise.resolve(window.BahoAI);
    if (widgetPromise) return widgetPromise;

    widgetPromise = new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src*="baho-ai-widget.js"]');
      var script = existing || document.createElement('script');
      var settled = false;
      var finish = function () {
        if (settled) return;
        settled = true;
        if (window.BahoAI && typeof window.BahoAI.open === 'function') resolve(window.BahoAI);
        else reject(new Error('Baho AI widget did not expose its API.'));
      };
      script.addEventListener('load', finish, { once: true });
      script.addEventListener('error', function () {
        if (!settled) { settled = true; reject(new Error('Could not load Baho AI widget.')); }
      }, { once: true });
      if (!existing) {
        script.src = WIDGET_SRC;
        script.defer = true;
        document.head.appendChild(script);
      } else if (window.BahoAI) {
        finish();
      } else {
        // Existing script may already have loaded before this launcher ran.
        setTimeout(finish, 0);
      }
    });
    return widgetPromise;
  }

  function makeButton() {
    if (document.getElementById(BUTTON_ID)) return;
    var existing = document.querySelector('.ai-float-btn');
    if (existing) {
      existing.addEventListener('click', function (event) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        loadWidget().then(function (api) { api.open(); }).catch(showLoadError);
      });
      return;
    }

    var button = document.createElement('button');
    button.type = 'button';
    button.id = BUTTON_ID;
    button.className = 'ai-float-btn';
    button.setAttribute('aria-label', 'Fungura Baho AI');
    button.setAttribute('title', 'Baza Baho AI');
    button.innerHTML = '<span class="ai-img" aria-hidden="true">✦</span>' +
      '<span class="ai-label"><span class="t1">Baho AI</span><span class="t2">Baza ikibazo cyawe</span></span>';
    button.style.cssText = 'position:fixed;left:16px;bottom:84px;z-index:2400;display:flex;align-items:center;gap:9px;padding:9px 15px 9px 9px;border:1px solid rgba(255,255,255,.75);border-radius:999px;background:linear-gradient(135deg,#2563eb,#9333ea);color:#fff;box-shadow:0 8px 26px rgba(0,0,0,.25);font:700 13px/1.2 system-ui,sans-serif;cursor:pointer;';
    var image = button.querySelector('.ai-img');
    image.style.cssText = 'width:36px;height:36px;display:grid;place-items:center;border-radius:50%;background:rgba(255,255,255,.2);font-size:22px;';
    button.querySelector('.ai-label').style.cssText = 'display:flex;flex-direction:column;text-align:left;gap:2px;';
    button.querySelector('.t2').style.cssText = 'font-size:10px;font-weight:500;opacity:.9;';
    button.addEventListener('click', function () {
      button.disabled = true;
      loadWidget().then(function (api) { api.open(); }).catch(showLoadError).finally(function () { button.disabled = false; });
    });
    (document.body || document.documentElement).appendChild(button);
  }

  function showLoadError() {
    var msg = 'Baho AI ntiyafungutse. Reba internet wongere ugerageze.';
    if (window.console && console.error) console.error('[Baho AI]', msg);
    var notice = document.getElementById('baho-ai-load-error');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'baho-ai-load-error';
      notice.setAttribute('role', 'status');
      notice.textContent = msg;
      notice.style.cssText = 'position:fixed;left:16px;bottom:135px;z-index:2501;max-width:280px;padding:10px 13px;border-radius:10px;background:#7f1d1d;color:white;font:13px system-ui,sans-serif;box-shadow:0 5px 20px #0003;';
      document.body.appendChild(notice);
      setTimeout(function () { notice.remove(); }, 5000);
    }
  }

  function start() {
    makeButton();
    loadWidget().catch(function (error) {
      if (window.console && console.warn) console.warn('[Baho AI] Widget will retry when opened.', error);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})(window, document);
