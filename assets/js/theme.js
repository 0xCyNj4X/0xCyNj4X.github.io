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

  /* Global scrollbar autohide: reveal ONLY during active scroll or when hovering a scrollbar edge */
  (function initScrollAutohide() {
    var timers = new WeakMap();

    function flashScroll(el, delayMs) {
      if (!el || !el.classList) return;
      el.classList.add('is-scrolling');
      var prev = timers.get(el);
      if (prev) clearTimeout(prev);
      timers.set(el, setTimeout(function () {
        el.classList.remove('is-scrolling');
        timers.delete(el);
      }, delayMs || 900));
    }

    document.addEventListener('scroll', function (e) {
      var target = e.target;
      if (!target || target === document || target === window) {
        flashScroll(document.documentElement, 950);
      } else if (target.nodeType === 1) {
        flashScroll(target, 950);
      }
    }, true);

    document.addEventListener('mousemove', function (e) {
      var vw = window.innerWidth || document.documentElement.clientWidth || 0;
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      var nearEdge = (vw - e.clientX <= 22) || (vh - e.clientY <= 18);
      document.documentElement.classList.toggle('is-scroll-edge', nearEdge);
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      document.documentElement.classList.remove('is-scroll-edge');
    });
  })();
})();
