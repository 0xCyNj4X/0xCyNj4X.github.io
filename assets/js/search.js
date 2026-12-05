(function () {
  function escapeRegex(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function highlightTextNodes(root, regex) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && n.nodeValue.trim() !== '' && !n.parentElement.closest('mark, script, style')) nodes.push(n);
    }

    nodes.forEach(function (textNode) {
      var text = textNode.nodeValue;
      regex.lastIndex = 0;
      if (!regex.test(text)) return;
      regex.lastIndex = 0;

      var frag = document.createDocumentFragment();
      var lastIdx = 0;
      var match;
      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
        var mark = document.createElement('mark');
        mark.className = 'term-search-hit';
        mark.textContent = match[0];
        frag.appendChild(mark);
        lastIdx = match.index + match[0].length;
        if (match[0].length === 0) break;
      }
      if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  function enhanceSearch() {
    try {
      var searchBox = document.querySelector('#topbar search');
      var input = document.getElementById('search-input');
      var results = document.getElementById('search-results');

      if (searchBox && !searchBox.querySelector('.term-search-kbd')) {
        var kbd = document.createElement('kbd');
        kbd.className = 'term-search-kbd';
        kbd.textContent = '/';
        searchBox.appendChild(kbd);
      }

      if (!input || !results) return;

      var statusBar = document.getElementById('term-search-status');
      if (!statusBar) {
        statusBar = document.createElement('div');
        statusBar.id = 'term-search-status';
        statusBar.innerHTML = '<span class="term-search-summary"></span><button type="button" id="term-search-clear">[esc] clear</button>';
        results.parentNode.insertBefore(statusBar, results);

        statusBar.querySelector('#term-search-clear').addEventListener('click', function () {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.blur();
        });
      }

      var isUpdating = false;
      function updateResultsUI() {
        if (isUpdating) return;
        var q = (input.value || '').trim();
        var summary = statusBar.querySelector('.term-search-summary');

        if (!q) { statusBar.classList.remove('is-visible'); return; }

        var articles = results.querySelectorAll('article');
        var count = articles.length;
        summary.innerHTML = '';
        summary.appendChild(document.createTextNode('> '));
        var strongCount = document.createElement('strong');
        strongCount.textContent = count + (count === 1 ? ' match' : ' matches');
        summary.appendChild(strongCount);
        summary.appendChild(document.createTextNode(' for "'));
        var strongQuery = document.createElement('strong');
        strongQuery.textContent = q;
        summary.appendChild(strongQuery);
        summary.appendChild(document.createTextNode('"'));
        statusBar.classList.add('is-visible');

        var terms = q.split(/\s+/).filter(function (t) { return t.length >= 2; });
        if (terms.length && count > 0) {
          var regex = new RegExp('(' + terms.map(escapeRegex).join('|') + ')', 'gi');
          isUpdating = true;
          articles.forEach(function (art) {
            var titleLink = art.querySelector('h2 a');
            var snippet = art.querySelector(':scope > p');
            if (titleLink) highlightTextNodes(titleLink, regex);
            if (snippet) highlightTextNodes(snippet, regex);
          });
          isUpdating = false;
        }
      }

      var observer = new MutationObserver(updateResultsUI);
      observer.observe(results, { childList: true });
      input.addEventListener('input', function () { setTimeout(updateResultsUI, 20); });

      document.addEventListener('keydown', function (e) {
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          var tag = document.activeElement ? document.activeElement.tagName : '';
          if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !document.activeElement.isContentEditable) {
            e.preventDefault();
            var trigger = document.getElementById('search-trigger');
            if (trigger && window.getComputedStyle(trigger).display !== 'none') trigger.click();
            input.focus();
          }
        } else if (e.key === 'Escape' && document.activeElement === input) {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          var cancelBtn = document.getElementById('search-cancel');
          if (cancelBtn && window.getComputedStyle(cancelBtn).display !== 'none') cancelBtn.click();
          input.blur();
        }
      });
    } catch (e) {
      console.error('Search enhance error:', e);
    }
  }

  if (document.readyState !== 'loading') enhanceSearch();
  else document.addEventListener('DOMContentLoaded', enhanceSearch);
  window.addEventListener('load', enhanceSearch);
})();
