(function () {
  var headings = [];

  function renameTocTitle() {
    document.querySelectorAll('#toc-bar .label').forEach(function (el) {
      if (el.textContent.trim().toLowerCase() === 'contents') el.textContent = 'Table of Contents';
    });
    var popupLabel = document.querySelector('#toc-popup .header .label');
    if (popupLabel) {
      popupLabel.textContent = '$ cat ~/.toc' + (headings.length ? '  [' + headings.length + ']' : '');
    }
  }

  function setBlogBlur(open) {
    document.body.classList.toggle('toc-popup-open', Boolean(open));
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
      var selector = [
        'article:not(.card-wrapper) .content h1:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h2:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h3:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h4:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h5:not([data-toc-skip])',
        'article:not(.card-wrapper) .content h6:not([data-toc-skip])'
      ].join(', ');

      headings = Array.prototype.slice.call(document.querySelectorAll(selector)).filter(function (h) {
        return !h.closest('#post-inline-toc');
      });
      renameTocTitle();
      if (!headings.length) return;

      var minLevel = 6;
      headings.forEach(function (h) {
        var lvl = parseInt(h.tagName.substring(1), 10);
        if (lvl < minLevel) minLevel = lvl;
      });

      function createList() {
        var ol = document.createElement('ol');
        ol.className = 'custom-toc-list';
        var topIdx = 0;

        headings.forEach(function (h, i) {
          if (!h.id) h.id = 'heading-' + i;
          var depth = Math.max(0, parseInt(h.tagName.substring(1), 10) - minLevel);
          var nextH = headings[i + 1];
          var nextDepth = nextH ? Math.max(0, parseInt(nextH.tagName.substring(1), 10) - minLevel) : 0;

          var li = document.createElement('li');
          li.className = 'custom-toc-item' + (depth > 0 ? ' is-sub' : '') + (depth > 0 && nextDepth < depth ? ' is-last-sub' : '');
          if (depth > 0) li.style.setProperty('--toc-depth', String(depth));

          var a = document.createElement('a');
          a.href = '#' + h.id;
          a.className = 'custom-toc-link';

          if (depth === 0) {
            topIdx += 1;
            var prefix = document.createElement('span');
            prefix.className = 'custom-toc-cli-prefix';
            prefix.textContent = (topIdx < 10 ? '0' + topIdx : String(topIdx)) + '.';
            a.appendChild(prefix);
          }

          var labelSpan = document.createElement('span');
          labelSpan.className = 'custom-toc-text';
          labelSpan.textContent = h.textContent.trim();
          a.appendChild(labelSpan);

          a.addEventListener('click', function (e) {
            var targetEl = document.getElementById(h.id);
            if (!targetEl) return;
            e.preventDefault();
            if (window.history && typeof window.history.replaceState === 'function') {
              window.history.replaceState(null, '', '#' + h.id);
            }
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setBlogBlur(false);
          });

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

      /* 1. Inline interactive TOC blended inside start of blog content */
      var contentEl = document.querySelector('article:not(.card-wrapper):not(.term-search-card) > .content');
      if (contentEl && !document.getElementById('post-inline-toc')) {
        var inlineNav = document.createElement('nav');
        inlineNav.id = 'post-inline-toc';
        inlineNav.setAttribute('aria-label', 'Table of Contents');

        var toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'post-inline-toc-toggle';
        toggleBtn.setAttribute('aria-expanded', 'true');

        var titleWrap = document.createElement('span');
        titleWrap.className = 'post-inline-toc-title-wrap';
        var promptEl = document.createElement('span');
        promptEl.className = 'post-inline-toc-prompt';
        promptEl.textContent = '#';
        var titleEl = document.createElement('span');
        titleEl.className = 'post-inline-toc-title';
        titleEl.textContent = 'Table of Contents';
        titleWrap.appendChild(promptEl);
        titleWrap.appendChild(titleEl);

        var rightWrap = document.createElement('span');
        rightWrap.className = 'post-inline-toc-right';
        var countPill = document.createElement('span');
        countPill.textContent = '[' + headings.length + (headings.length === 1 ? ' section]' : ' sections]');
        var chevron = document.createElement('span');
        chevron.className = 'post-inline-toc-chevron';
        chevron.textContent = '[-]';
        rightWrap.appendChild(countPill);
        rightWrap.appendChild(chevron);

        toggleBtn.appendChild(titleWrap);
        toggleBtn.appendChild(rightWrap);

        var inlineBody = document.createElement('div');
        inlineBody.className = 'post-inline-toc-body';
        inlineBody.appendChild(createList());

        toggleBtn.addEventListener('click', function () {
          var collapsed = inlineNav.classList.toggle('is-collapsed');
          toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
          chevron.textContent = collapsed ? '[+]' : '[-]';
        });

        inlineNav.appendChild(toggleBtn);
        inlineNav.appendChild(inlineBody);
        contentEl.insertBefore(inlineNav, contentEl.firstChild);
      }

      /* 2. Desktop floating terminal TOC popup */
      if (!document.getElementById('custom-floating-toc')) {
        var container = document.createElement('div');
        container.id = 'custom-floating-toc';

        var flyoutWrap = document.createElement('div');
        flyoutWrap.className = 'toc-flyout-wrap';

        var flyout = document.createElement('div');
        flyout.className = 'toc-flyout';
        flyout.setAttribute('role', 'region');
        flyout.setAttribute('aria-label', 'Terminal Table of Contents');

        var header = document.createElement('div');
        header.className = 'toc-flyout-header';

        var headerLeft = document.createElement('div');
        headerLeft.className = 'toc-flyout-header-left';

        var dots = document.createElement('span');
        dots.className = 'toc-flyout-dots';
        dots.innerHTML =
          '<span class="toc-flyout-dot-red"></span>' +
          '<span class="toc-flyout-dot-yellow"></span>' +
          '<span class="toc-flyout-dot-green"></span>';

        var title = document.createElement('span');
        title.className = 'toc-flyout-title';
        title.textContent = '$ cat ~/.toc';

        headerLeft.appendChild(dots);
        headerLeft.appendChild(title);

        var count = document.createElement('span');
        count.className = 'toc-flyout-count';
        count.textContent = '[' + headings.length + (headings.length === 1 ? ' entry]' : ' entries]');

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

        container.addEventListener('mouseenter', function () { setBlogBlur(true); });
        container.addEventListener('mouseleave', function () { setBlogBlur(false); });
        container.addEventListener('focusin', function () { setBlogBlur(true); });
        container.addEventListener('focusout', function (e) {
          if (!container.contains(e.relatedTarget)) setBlogBlur(false);
        });
      }

      /* 3. Mobile terminal TOC popup content */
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
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setBlogBlur(false);
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('#toc-solo-trigger, #toc-bar')) setTimeout(buildToc, 50);
  });
})();
