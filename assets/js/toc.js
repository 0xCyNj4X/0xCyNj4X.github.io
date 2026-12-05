(function () {
  var headings = [];

  function renameTocTitle() {
    document.querySelectorAll('#toc-bar .label, #toc-popup-header .label').forEach(function (el) {
      if (el.textContent.trim().toLowerCase() === 'contents') el.textContent = 'Table of Contents';
    });
  }

  function updateActiveHeading() {
    if (!headings.length) return;
    var currentId = headings[0].id;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top <= 160) currentId = headings[i].id;
      else break;
    }

    document.querySelectorAll('.custom-toc-link').forEach(function (link) {
      var active = link.getAttribute('href') === '#' + currentId;
      link.classList.toggle('custom-toc-active', active);
      var li = link.closest('li');
      if (li) li.classList.toggle('is-active-li', active);
    });

    document.querySelectorAll('.toc-minimap-bar').forEach(function (bar) {
      bar.classList.toggle('custom-toc-active', bar.getAttribute('data-target') === currentId);
    });
  }

  function buildToc() {
    try {
      renameTocTitle();

      var selector = [
        'article:not(.card-wrapper) .content h1:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h2:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h3:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h4:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h5:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h6:not([data-toc-skip])'
      ].join(', ');

      headings = Array.prototype.slice.call(document.querySelectorAll(selector));
      if (!headings.length) return;

      var minLevel = 6;
      headings.forEach(function (h) {
        var lvl = parseInt(h.tagName.substring(1), 10);
        if (lvl < minLevel) minLevel = lvl;
      });

      function createList() {
        var ol = document.createElement('ol');
        ol.className = 'custom-toc-list';

        headings.forEach(function (h, i) {
          if (!h.id) h.id = 'heading-' + i;
          var depth = Math.max(0, parseInt(h.tagName.substring(1), 10) - minLevel);
          var li = document.createElement('li');
          li.className = 'custom-toc-item';

          var a = document.createElement('a');
          a.href = '#' + h.id;
          a.className = 'custom-toc-link';
          a.style.paddingLeft = (14 + depth * 16) + 'px';

          if (depth > 0) {
            var prefix = document.createElement('span');
            prefix.className = 'custom-toc-sub-prefix';
            prefix.textContent = '└';
            a.appendChild(prefix);
          }

          a.appendChild(document.createTextNode(h.textContent.trim()));
          li.appendChild(a);
          ol.appendChild(li);
        });

        return ol;
      }

      function createMinimap() {
        var map = document.createElement('div');
        map.className = 'toc-minimap';
        map.setAttribute('aria-label', 'Table of Contents');

        headings.forEach(function (h, i) {
          if (!h.id) h.id = 'heading-' + i;
          var depth = Math.max(0, parseInt(h.tagName.substring(1), 10) - minLevel);
          var bar = document.createElement('a');
          bar.href = '#' + h.id;
          bar.className = 'toc-minimap-bar';
          bar.setAttribute('data-target', h.id);
          bar.setAttribute('title', h.textContent.trim());
          bar.style.width = (depth === 0 ? 24 : (depth === 1 ? 15 : 9)) + 'px';
          map.appendChild(bar);
        });

        return map;
      }

      if (!document.getElementById('custom-floating-toc')) {
        var container = document.createElement('div');
        container.id = 'custom-floating-toc';

        var flyoutWrap = document.createElement('div');
        flyoutWrap.className = 'toc-flyout-wrap';

        var flyout = document.createElement('div');
        flyout.className = 'toc-flyout';

        var header = document.createElement('div');
        header.className = 'toc-flyout-header';

        var headerLeft = document.createElement('div');
        headerLeft.className = 'toc-flyout-header-left';

        var dot = document.createElement('span');
        dot.className = 'toc-flyout-dot';
        var title = document.createElement('span');
        title.className = 'toc-flyout-title';
        title.textContent = 'Table of Contents';
        headerLeft.appendChild(dot);
        headerLeft.appendChild(title);

        var count = document.createElement('span');
        count.className = 'toc-flyout-count';
        count.textContent = headings.length + (headings.length === 1 ? ' section' : ' sections');

        header.appendChild(headerLeft);
        header.appendChild(count);

        var body = document.createElement('div');
        body.className = 'toc-flyout-body';
        body.appendChild(createList());

        flyout.appendChild(header);
        flyout.appendChild(body);
        flyoutWrap.appendChild(flyout);

        container.appendChild(flyoutWrap);
        container.appendChild(createMinimap());
        document.body.appendChild(container);
      }

      var mobileToc = document.querySelector('#toc-popup-content');
      if (mobileToc) {
        if (!mobileToc.querySelector('.custom-toc-list')) {
          mobileToc.innerHTML = '';
          mobileToc.appendChild(createList());
        }
        if (!mobileToc.getAttribute('data-toc-close-bound')) {
          mobileToc.setAttribute('data-toc-close-bound', '1');
          mobileToc.addEventListener('click', function (e) {
            if (!e.target.closest('.custom-toc-link')) return;
            var closeBtn = document.getElementById('toc-popup-close');
            if (closeBtn) {
              closeBtn.click();
            } else {
              var popup = document.getElementById('toc-popup');
              if (popup && typeof popup.close === 'function' && popup.open) popup.close();
              document.documentElement.classList.remove('overflow-hidden');
              document.body.classList.remove('overflow-hidden');
            }
          });
        }
      }

      updateActiveHeading();
    } catch (e) {
      console.error('TOC build error:', e);
    }
  }

  if (document.readyState !== 'loading') buildToc();
  else document.addEventListener('DOMContentLoaded', buildToc);
  window.addEventListener('load', function () { buildToc(); setTimeout(buildToc, 400); });
  window.addEventListener('scroll', updateActiveHeading, { passive: true });
  document.addEventListener('click', function (e) {
    if (e.target.closest('#toc-solo-trigger, #toc-bar')) setTimeout(buildToc, 50);
  });
})();
