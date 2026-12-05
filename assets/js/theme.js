(function () {
  var STORAGE_KEY = 'cynj4x-theme';

  /* Unregister any legacy PWA service workers & caches so normal refresh always loads fresh assets */
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (reg) { reg.unregister(); });
      });
    }
    if ('caches' in window) {
      caches.keys().then(function (keys) {
        keys.forEach(function (k) { caches.delete(k); });
      });
    }
  } catch (e) {}
  var SUN_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>' +
    '</svg>';
  var MOON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>' +
    '</svg>';

  function getCurrentTheme() {
    var saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem('mode'); } catch (e) {}
    if (saved === 'light' || saved === 'dark') return saved;
    var attr = document.documentElement.getAttribute('data-mode') || document.documentElement.getAttribute('data-bs-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function applyTheme(mode, persist) {
    document.documentElement.setAttribute('data-mode', mode);
    document.documentElement.setAttribute('data-bs-theme', mode);
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, mode); sessionStorage.setItem('mode', mode); } catch (e) {}
      try { window.postMessage({ direction: 'mode-toggle', message: mode }, '*'); } catch (e) {}
    }
    var btn = document.getElementById('custom-theme-toggle');
    if (btn) {
      var nextLabel = mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
      btn.innerHTML = mode === 'dark' ? SUN_SVG : MOON_SVG;
      btn.setAttribute('title', nextLabel);
      btn.setAttribute('aria-label', nextLabel);
    }
  }

  try {
    var initialSaved = localStorage.getItem(STORAGE_KEY);
    if (initialSaved === 'light' || initialSaved === 'dark') {
      applyTheme(initialSaved, false);
      sessionStorage.setItem('mode', initialSaved);
    }
  } catch (e) {}

  function mountThemeToggle() {
    try {
      var topbar = document.getElementById('topbar');
      if (!topbar || document.getElementById('custom-theme-toggle')) return;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'custom-theme-toggle';

      var searchEl = topbar.querySelector('search');
      if (searchEl && searchEl.parentNode === topbar) {
        searchEl.insertAdjacentElement('afterend', btn);
      } else {
        topbar.appendChild(btn);
      }

      btn.addEventListener('click', function () {
        applyTheme(getCurrentTheme() === 'dark' ? 'light' : 'dark', true);
      });

      applyTheme(getCurrentTheme(), false);
    } catch (e) {
      console.error('Theme toggle error:', e);
    }
  }

  if (document.readyState !== 'loading') mountThemeToggle();
  else document.addEventListener('DOMContentLoaded', mountThemeToggle);
  window.addEventListener('load', mountThemeToggle);
})();
