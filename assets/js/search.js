(function () {
  var activeFilter = 'all';
  var searchJsonCache = null;
  var searchJsonPromise = null;

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizePath(p) {
    try { return decodeURIComponent(p || '/').replace(/\/+$/, '') || '/'; }
    catch (e) { return (p || '/').replace(/\/+$/, '') || '/'; }
  }

  function readJsonScript(id, fallback) {
    var el = document.getElementById(id);
    if (!el) return fallback;
    try { return JSON.parse(el.textContent); } catch (e) { return fallback; }
  }

  function fetchFullSearchContent(onLoaded) {
    if (searchJsonCache) return;
    if (!searchJsonPromise) {
      searchJsonPromise = fetch('/assets/js/data/search.json')
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (items) {
          var byUrl = {};
          if (Array.isArray(items)) {
            items.forEach(function (it) {
              if (it && it.url) byUrl[normalizePath(it.url)] = it.content || it.snippet || '';
            });
          }
          searchJsonCache = byUrl;
          if (typeof onLoaded === 'function') onLoaded();
        })
        .catch(function () { searchJsonCache = {}; });
    } else if (typeof onLoaded === 'function') {
      searchJsonPromise.then(onLoaded);
    }
  }

  function highlightTextNodes(root, regex) {
    if (!root || !regex) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && n.nodeValue.trim() !== '' && !n.parentElement.closest('mark, script, style')) {
        nodes.push(n);
      }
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

  function makeHighlightRegex(tokens) {
    var valid = (tokens || []).filter(function (t) { return t.length >= 1; });
    if (!valid.length) return null;
    valid.sort(function (a, b) { return b.length - a.length; });
    return new RegExp('(' + valid.map(escapeRegex).join('|') + ')', 'gi');
  }

  function matchesAllTokens(haystack, tokens) {
    if (!haystack) return false;
    var lower = haystack.toLowerCase();
    return tokens.every(function (t) { return lower.indexOf(t) !== -1; });
  }

  function buildSnippet(post, bodyContent, tokens) {
    var base = (post.desc || '').trim();
    var body = (bodyContent || '').replace(/\s+/g, ' ').trim();
    var lowerBody = body.toLowerCase();
    var hitIdx = -1;

    if (tokens.length && (!base || !matchesAllTokens(base, tokens))) {
      for (var i = 0; i < tokens.length; i++) {
        var idx = lowerBody.indexOf(tokens[i]);
        if (idx !== -1 && (hitIdx === -1 || idx < hitIdx)) hitIdx = idx;
      }
      if (hitIdx !== -1) {
        var start = Math.max(0, hitIdx - 48);
        var slice = body.slice(start, start + 180).trim();
        return (start > 0 ? '...' : '') + slice + (start + 180 < body.length ? '...' : '');
      }
    }

    return base || body.slice(0, 180);
  }

  function updatePromptFindCommand(query, filter) {
    var breadcrumb = document.getElementById('breadcrumb');
    if (!breadcrumb) return;
    var cmdEl = breadcrumb.querySelector('.term-prompt-cmd');
    if (!cmdEl) return;

    if (!query) {
      var base = breadcrumb.getAttribute('data-base-cmd');
      if (base) cmdEl.textContent = base;
      return;
    }

    if (!breadcrumb.getAttribute('data-base-cmd')) {
      breadcrumb.setAttribute('data-base-cmd', cmdEl.textContent || 'ls ~/write-ups/');
    }

    var scopePath = '~/write-ups/';
    if (filter === 'categories') scopePath = '~/write-ups/categories/';
    else if (filter === 'tags') scopePath = '~/write-ups/tags/';
    var safeQ = query.replace(/"/g, '');
    cmdEl.textContent = 'find ' + scopePath + ' -iname "*' + safeQ + '*"';
  }

  function renderNoteCard(post, bodyContent, tokens, regex) {
    var art = document.createElement('article');
    art.className = 'term-search-note-card';

    var link = document.createElement('a');
    link.href = post.url;
    link.className = 'term-search-note-link';

    if (post.image) {
      var thumbWrap = document.createElement('div');
      thumbWrap.className = 'term-search-note-thumb';
      var img = document.createElement('img');
      img.src = post.image;
      img.alt = post.imageAlt || post.title || '';
      img.loading = 'lazy';
      thumbWrap.appendChild(img);
      link.appendChild(thumbWrap);
    }

    var body = document.createElement('div');
    body.className = 'term-search-note-body';

    var h2 = document.createElement('h2');
    h2.className = 'term-search-note-title';
    if (post.pin) {
      var pinIcon = document.createElement('i');
      pinIcon.className = 'fas fa-thumbtack card-title-pin';
      pinIcon.setAttribute('aria-hidden', 'true');
      h2.appendChild(pinIcon);
    }
    var titleText = document.createElement('span');
    titleText.textContent = post.title || '';
    if (regex) highlightTextNodes(titleText, regex);
    h2.appendChild(titleText);
    body.appendChild(h2);

    var p = document.createElement('p');
    p.className = 'term-search-note-snippet';
    p.textContent = buildSnippet(post, bodyContent, tokens);
    if (regex) highlightTextNodes(p, regex);
    body.appendChild(p);

    var meta = document.createElement('div');
    meta.className = 'term-search-note-meta';

    var dateSpan = document.createElement('span');
    var dateIcon = document.createElement('i');
    dateIcon.className = 'far fa-calendar fa-fw';
    var dateVal = document.createElement('span');
    dateVal.textContent = (post.updated && post.updated.trim()) ? post.updated : (post.date || '');
    dateSpan.appendChild(dateIcon);
    dateSpan.appendChild(dateVal);
    meta.appendChild(dateSpan);

    if (post.readTime) {
      var rtSpan = document.createElement('span');
      var rtIcon = document.createElement('i');
      rtIcon.className = 'far fa-clock fa-fw';
      var rtVal = document.createElement('span');
      rtVal.textContent = post.readTime;
      rtSpan.appendChild(rtIcon);
      rtSpan.appendChild(rtVal);
      meta.appendChild(rtSpan);
    }

    if (Array.isArray(post.categories) && post.categories.length) {
      var catPill = document.createElement('span');
      catPill.className = 'card-cat-pill';
      var catIcon = document.createElement('i');
      catIcon.className = 'far fa-folder fa-fw';
      var catText = document.createElement('span');
      catText.textContent = post.categories.join(', ');
      if (regex) highlightTextNodes(catText, regex);
      catPill.appendChild(catIcon);
      catPill.appendChild(catText);
      meta.appendChild(catPill);
    }

    body.appendChild(meta);

    if (Array.isArray(post.tags) && post.tags.length) {
      var tagsRow = document.createElement('div');
      tagsRow.className = 'term-search-note-tags';
      var tIcon = document.createElement('i');
      tIcon.className = 'fas fa-tags fa-fw';
      tagsRow.appendChild(tIcon);

      post.tags.forEach(function (tg) {
        var pill = document.createElement('span');
        pill.className = 'card-tag-pill';
        var pillText = document.createElement('span');
        pillText.textContent = '#' + tg;
        if (regex) highlightTextNodes(pillText, regex);
        pill.appendChild(pillText);
        tagsRow.appendChild(pill);
      });
      body.appendChild(tagsRow);
    }

    link.appendChild(body);
    art.appendChild(link);
    return art;
  }

  function renderArchiveCard(item, kind, regex) {
    var art = document.createElement('article');
    art.className = 'term-search-card term-search-card-' + kind;

    var link = document.createElement('a');
    link.href = item.url;
    link.className = 'term-search-archive-link';

    var left = document.createElement('div');
    left.className = 'term-search-archive-title';
    var icon = document.createElement('i');
    icon.className = kind === 'category' ? 'far fa-folder-open fa-fw' : 'fas fa-hashtag fa-fw';
    var nameSpan = document.createElement('span');
    nameSpan.textContent = item.name || '';
    if (regex) highlightTextNodes(nameSpan, regex);
    left.appendChild(icon);
    left.appendChild(nameSpan);

    var count = document.createElement('span');
    count.className = 'term-search-archive-count';
    var n = Number(item.count) || 0;
    count.textContent = n + (n === 1 ? ' note' : ' notes');

    link.appendChild(left);
    link.appendChild(count);
    art.appendChild(link);
    return art;
  }

  function renderGroupSection(label, count, kindClass, cards) {
    var sec = document.createElement('section');
    sec.className = 'term-search-group term-search-group-' + kindClass;

    var head = document.createElement('div');
    head.className = 'term-search-group-header';

    var title = document.createElement('span');
    title.className = 'term-search-group-title';
    title.textContent = '> ' + label;

    var badge = document.createElement('span');
    badge.className = 'term-search-group-count';
    badge.textContent = '[' + count + ']';

    head.appendChild(title);
    head.appendChild(badge);
    sec.appendChild(head);

    var listEl = document.createElement('div');
    listEl.className = kindClass === 'notes' ? 'term-search-notes-list' : 'term-search-group-grid';
    cards.forEach(function (card) { listEl.appendChild(card); });
    sec.appendChild(listEl);

    return sec;
  }

  function enhanceSearch() {
    try {
      var searchBox = document.querySelector('#topbar search');
      var input = document.getElementById('search-input');
      var results = document.getElementById('search-results');
      var cancelBtn = document.getElementById('search-cancel');
      var triggerBtn = document.getElementById('search-trigger');

      if (searchBox && !searchBox.querySelector('.term-search-kbd')) {
        var kbd = document.createElement('kbd');
        kbd.className = 'term-search-kbd';
        kbd.textContent = '/';
        searchBox.appendChild(kbd);
      }

      if (!input || !results) return;
      if (input.getAttribute('data-term-search-bound')) return;
      input.setAttribute('data-term-search-bound', '1');

      var toolbar = document.getElementById('term-search-toolbar');
      if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'term-search-toolbar';
        toolbar.innerHTML =
          '<div id="term-search-status">' +
            '<span class="term-search-summary"></span>' +
            '<button type="button" id="term-search-clear">[esc] clear</button>' +
          '</div>' +
          '<div id="term-search-tabs" role="tablist" aria-label="Filter search results"></div>';
        results.parentNode.insertBefore(toolbar, results);

        toolbar.querySelector('#term-search-clear').addEventListener('click', function () {
          input.value = '';
          activeFilter = 'all';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          if (cancelBtn && window.getComputedStyle(cancelBtn).display !== 'none') cancelBtn.click();
          input.blur();
          renderSearch();
        });
      }

      var statusBar = document.getElementById('term-search-status');
      var tabsBar = document.getElementById('term-search-tabs');

      function renderSearch() {
        var q = (input.value || '').trim();
        var summary = statusBar.querySelector('.term-search-summary');

        updatePromptFindCommand(q, activeFilter);

        if (!q) {
          var isMobileSearchOpen = cancelBtn && cancelBtn.classList.contains('d-block');
          if (isMobileSearchOpen) {
            statusBar.classList.add('is-visible');
            summary.innerHTML = '<span class="term-search-find-hint">$ find ~/write-ups/ -iname "..." — search notes, categories, or tags</span>';
            tabsBar.innerHTML = '';
            tabsBar.classList.remove('is-visible');
          } else {
            statusBar.classList.remove('is-visible');
            tabsBar.innerHTML = '';
            tabsBar.classList.remove('is-visible');
          }
          results.innerHTML = '';
          return;
        }

        fetchFullSearchContent(function () {
          if ((input.value || '').trim() === q) renderSearch();
        });

        var tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
        var regex = makeHighlightRegex(tokens);
        var siteData = readJsonScript('sidebar-categories-data', { categories: [], tags: [] });
        var postsData = readJsonScript('sidebar-posts-data', []);
        var bodyMap = searchJsonCache || {};

        var matchedNotes = postsData.filter(function (post) {
          var bodyText = bodyMap[normalizePath(post.url)] || '';
          var combined = [
            post.title || '',
            post.desc || '',
            Array.isArray(post.categories) ? post.categories.join(' ') : '',
            Array.isArray(post.tags) ? post.tags.join(' ') : '',
            bodyText
          ].join(' ');
          return matchesAllTokens(combined, tokens);
        });

        var matchedCats = (Array.isArray(siteData.categories) ? siteData.categories : []).filter(function (cat) {
          return matchesAllTokens(cat.name || '', tokens);
        });

        var matchedTags = (Array.isArray(siteData.tags) ? siteData.tags : []).filter(function (tag) {
          return matchesAllTokens(tag.name || '', tokens);
        });

        var totalCount = matchedNotes.length + matchedCats.length + matchedTags.length;

        summary.innerHTML = '';
        var findChip = document.createElement('span');
        findChip.className = 'term-search-find-cmd';
        findChip.textContent = '$ find ' +
          (activeFilter === 'categories' ? '~/write-ups/categories/' : (activeFilter === 'tags' ? '~/write-ups/tags/' : '~/write-ups/')) +
          ' -iname "*' + q + '*" · ';
        summary.appendChild(findChip);

        var shownCount = activeFilter === 'notes'
          ? matchedNotes.length
          : (activeFilter === 'categories' ? matchedCats.length : (activeFilter === 'tags' ? matchedTags.length : totalCount));

        var strongCount = document.createElement('strong');
        strongCount.textContent = shownCount + (shownCount === 1 ? ' match' : ' matches');
        summary.appendChild(strongCount);
        statusBar.classList.add('is-visible');

        var tabsDef = [
          { key: 'all', label: 'All', count: totalCount },
          { key: 'notes', label: 'Notes', count: matchedNotes.length },
          { key: 'categories', label: 'Categories', count: matchedCats.length },
          { key: 'tags', label: 'Tags', count: matchedTags.length }
        ];

        tabsBar.innerHTML = '';
        tabsBar.classList.add('is-visible');
        tabsDef.forEach(function (t) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'term-search-tab' + (activeFilter === t.key ? ' is-active' : '');
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', activeFilter === t.key ? 'true' : 'false');
          btn.innerHTML = '';
          btn.appendChild(document.createTextNode(t.label + ' '));
          var cnt = document.createElement('span');
          cnt.className = 'term-search-tab-count';
          cnt.textContent = '[' + t.count + ']';
          btn.appendChild(cnt);
          btn.addEventListener('click', function () {
            activeFilter = t.key;
            renderSearch();
          });
          tabsBar.appendChild(btn);
        });

        results.innerHTML = '';

        if (activeFilter === 'all') {
          if (!totalCount) {
            var emptyAll = document.createElement('p');
            emptyAll.className = 'term-search-empty';
            emptyAll.textContent = '> No notes, categories, or tags matched "' + q + '".';
            results.appendChild(emptyAll);
            return;
          }

          if (matchedNotes.length) {
            results.appendChild(renderGroupSection(
              'Notes',
              matchedNotes.length,
              'notes',
              matchedNotes.map(function (p) { return renderNoteCard(p, bodyMap[normalizePath(p.url)], tokens, regex); })
            ));
          }
          if (matchedCats.length) {
            results.appendChild(renderGroupSection(
              'Categories',
              matchedCats.length,
              'categories',
              matchedCats.map(function (c) { return renderArchiveCard(c, 'category', regex); })
            ));
          }
          if (matchedTags.length) {
            results.appendChild(renderGroupSection(
              'Tags',
              matchedTags.length,
              'tags',
              matchedTags.map(function (tg) { return renderArchiveCard(tg, 'tag', regex); })
            ));
          }
        } else if (activeFilter === 'notes') {
          if (!matchedNotes.length) {
            var emptyN = document.createElement('p');
            emptyN.className = 'term-search-empty';
            emptyN.textContent = '> No notes matched "' + q + '".';
            results.appendChild(emptyN);
            return;
          }
          results.appendChild(renderGroupSection(
            'Notes',
            matchedNotes.length,
            'notes',
            matchedNotes.map(function (p) { return renderNoteCard(p, bodyMap[normalizePath(p.url)], tokens, regex); })
          ));
        } else if (activeFilter === 'categories') {
          if (!matchedCats.length) {
            var emptyC = document.createElement('p');
            emptyC.className = 'term-search-empty';
            emptyC.textContent = '> No categories matched "' + q + '".';
            results.appendChild(emptyC);
            return;
          }
          results.appendChild(renderGroupSection(
            'Categories',
            matchedCats.length,
            'categories',
            matchedCats.map(function (c) { return renderArchiveCard(c, 'category', regex); })
          ));
        } else if (activeFilter === 'tags') {
          if (!matchedTags.length) {
            var emptyT = document.createElement('p');
            emptyT.className = 'term-search-empty';
            emptyT.textContent = '> No tags matched "' + q + '".';
            results.appendChild(emptyT);
            return;
          }
          results.appendChild(renderGroupSection(
            'Tags',
            matchedTags.length,
            'tags',
            matchedTags.map(function (tg) { return renderArchiveCard(tg, 'tag', regex); })
          ));
        }
      }

      input.addEventListener('focus', function () { fetchFullSearchContent(); });
      input.addEventListener('input', renderSearch);

      if (triggerBtn) {
        triggerBtn.addEventListener('click', function () {
          setTimeout(renderSearch, 0);
        });
      }
      if (cancelBtn) {
        cancelBtn.addEventListener('click', function () {
          activeFilter = 'all';
          setTimeout(function () { updatePromptFindCommand('', 'all'); renderSearch(); }, 0);
        });
      }

      document.addEventListener('keydown', function (e) {
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          var tag = document.activeElement ? document.activeElement.tagName : '';
          if (tag !== 'INPUT' && tag !== 'TEXTAREA' && (!document.activeElement || !document.activeElement.isContentEditable)) {
            e.preventDefault();
            if (triggerBtn && window.getComputedStyle(triggerBtn).display !== 'none') triggerBtn.click();
            input.focus();
          }
        } else if (e.key === 'Escape' && document.activeElement === input) {
          input.value = '';
          activeFilter = 'all';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          if (cancelBtn && window.getComputedStyle(cancelBtn).display !== 'none') cancelBtn.click();
          input.blur();
          renderSearch();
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
