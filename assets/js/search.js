(function () {
  var activeFilter = 'all';
  var currentPage = 1;
  var lastQuery = '';
  var searchJsonCache = null;
  var searchJsonPromise = null;

  var PAGE_SIZE_BY_FILTER = {
    all: 6,
    notes: 5,
    categories: 12,
    tags: 12
  };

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

  function updatePromptFindCommand(query, filter, shownCount) {
    var breadcrumb = document.getElementById('breadcrumb');
    if (!breadcrumb) return;
    var cmdEl = breadcrumb.querySelector('.term-prompt-cmd');
    if (!cmdEl) return;

    var matchesEl = breadcrumb.querySelector('.term-prompt-matches');

    if (!query) {
      var base = breadcrumb.getAttribute('data-base-cmd');
      if (base) cmdEl.textContent = base;
      if (matchesEl) matchesEl.remove();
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

    if (!matchesEl) {
      matchesEl = document.createElement('span');
      matchesEl.className = 'term-prompt-matches';
      var cursor = breadcrumb.querySelector('.term-cursor');
      if (cursor) breadcrumb.insertBefore(matchesEl, cursor);
      else breadcrumb.appendChild(matchesEl);
    }
    var n = Number(shownCount) || 0;
    matchesEl.textContent = '[' + n + (n === 1 ? ' match]' : ' matches]');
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

  function renderGroupSection(label, totalKindCount, kindClass, cards) {
    var sec = document.createElement('section');
    sec.className = 'term-search-group term-search-group-' + kindClass;

    var head = document.createElement('div');
    head.className = 'term-search-group-header';

    var title = document.createElement('span');
    title.className = 'term-search-group-title';
    title.textContent = '> ' + label;

    var badge = document.createElement('span');
    badge.className = 'term-search-group-count';
    badge.textContent = '[' + totalKindCount + ']';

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
      var wrapper = document.getElementById('search-result-wrapper');
      var cancelBtn = document.getElementById('search-cancel');
      var triggerBtn = document.getElementById('search-trigger');

      if (!input || !results) return;
      if (input.getAttribute('data-term-search-bound')) return;
      input.setAttribute('data-term-search-bound', '1');

      if (searchBox && !searchBox.querySelector('.term-search-kbd')) {
        var kbd = document.createElement('kbd');
        kbd.className = 'term-search-kbd';
        kbd.textContent = '/';
        searchBox.appendChild(kbd);
      }

      function clearSearch(closeMobile) {
        input.value = '';
        activeFilter = 'all';
        currentPage = 1;
        lastQuery = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (closeMobile && cancelBtn && window.getComputedStyle(cancelBtn).display !== 'none') {
          cancelBtn.click();
        }
        input.blur();
        renderSearch();
      }

      if (searchBox && !document.getElementById('term-topbar-clear')) {
        var topClearBtn = document.createElement('button');
        topClearBtn.type = 'button';
        topClearBtn.id = 'term-topbar-clear';
        topClearBtn.textContent = '[esc] clear';
        topClearBtn.setAttribute('aria-label', 'Clear search');
        topClearBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          clearSearch(false);
        });
        searchBox.appendChild(topClearBtn);
      }

      var toolbar = document.getElementById('term-search-toolbar');
      if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'term-search-toolbar';
        toolbar.innerHTML = '<div id="term-search-tabs" role="tablist" aria-label="Filter search results"></div>';
        results.parentNode.insertBefore(toolbar, results);
      }

      var paginationNav = document.getElementById('term-search-pagination');
      if (!paginationNav && wrapper) {
        paginationNav = document.createElement('nav');
        paginationNav.id = 'term-search-pagination';
        paginationNav.setAttribute('aria-label', 'Search Page Navigation');
        wrapper.appendChild(paginationNav);
      }

      var tabsBar = document.getElementById('term-search-tabs');

      function renderPagination(page, totalPages) {
        if (!paginationNav) return;
        if (totalPages < 1) {
          paginationNav.classList.remove('is-visible');
          paginationNav.innerHTML = '';
          document.body.classList.remove('has-search-pagination');
          return;
        }

        document.body.classList.add('has-search-pagination');
        paginationNav.classList.add('is-visible');
        paginationNav.innerHTML = '';

        var ul = document.createElement('ul');
        ul.className = 'pagination align-items-center mb-0';

        /* Prev */
        var prevLi = document.createElement('li');
        prevLi.className = 'page-item' + (page <= 1 ? ' disabled' : '');
        var prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'page-link';
        prevBtn.setAttribute('aria-label', 'previous-search-page');
        prevBtn.disabled = page <= 1;
        prevBtn.innerHTML = '<i class="fas fa-angle-left"></i>';
        if (page > 1) {
          prevBtn.addEventListener('click', function () {
            currentPage = page - 1;
            renderSearch();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        }
        prevLi.appendChild(prevBtn);
        ul.appendChild(prevLi);

        /* Current / Total */
        var idxLi = document.createElement('li');
        idxLi.className = 'page-index';
        idxLi.setAttribute('aria-current', 'page');
        idxLi.innerHTML =
          '<span class="page-index-current">' + page + '</span>' +
          '<span class="page-index-sep">/</span>' +
          '<span class="page-index-total">' + totalPages + '</span>';
        ul.appendChild(idxLi);

        /* Next */
        var nextLi = document.createElement('li');
        nextLi.className = 'page-item' + (page >= totalPages ? ' disabled' : '');
        var nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'page-link';
        nextBtn.setAttribute('aria-label', 'next-search-page');
        nextBtn.disabled = page >= totalPages;
        nextBtn.innerHTML = '<i class="fas fa-angle-right"></i>';
        if (page < totalPages) {
          nextBtn.addEventListener('click', function () {
            currentPage = page + 1;
            renderSearch();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          });
        }
        nextLi.appendChild(nextBtn);
        ul.appendChild(nextLi);

        paginationNav.appendChild(ul);
      }

      function renderSearch() {
        var q = (input.value || '').trim();
        if (q !== lastQuery) {
          currentPage = 1;
          lastQuery = q;
        }

        if (searchBox) searchBox.classList.toggle('has-query', q.length > 0);

        if (!q) {
          updatePromptFindCommand('', activeFilter, 0);
          tabsBar.innerHTML = '';
          tabsBar.classList.remove('is-visible');
          results.innerHTML = '';
          renderPagination(1, 0);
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
        var shownCount = activeFilter === 'notes'
          ? matchedNotes.length
          : (activeFilter === 'categories' ? matchedCats.length : (activeFilter === 'tags' ? matchedTags.length : totalCount));

        updatePromptFindCommand(q, activeFilter, shownCount);

        /* Render filter tabs + mobile match count */
        var tabsDef = [
          { key: 'all', label: 'All', count: totalCount },
          { key: 'notes', label: 'Notes', count: matchedNotes.length },
          { key: 'categories', label: 'Categories', count: matchedCats.length },
          { key: 'tags', label: 'Tags', count: matchedTags.length }
        ];

        tabsBar.innerHTML = '';
        tabsBar.classList.add('is-visible');

        var tabsGroup = document.createElement('div');
        tabsGroup.className = 'term-search-tabs-group';

        tabsDef.forEach(function (t) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'term-search-tab' + (activeFilter === t.key ? ' is-active' : '');
          btn.setAttribute('role', 'tab');
          btn.setAttribute('aria-selected', activeFilter === t.key ? 'true' : 'false');

          var pfx = document.createElement('span');
          pfx.className = 'term-search-tab-prefix';
          pfx.textContent = '>';
          btn.appendChild(pfx);
          btn.appendChild(document.createTextNode(t.label));

          var cnt = document.createElement('span');
          cnt.className = 'term-search-tab-count';
          cnt.textContent = '[' + t.count + ']';
          btn.appendChild(cnt);

          btn.addEventListener('click', function () {
            activeFilter = t.key;
            currentPage = 1;
            renderSearch();
          });
          tabsGroup.appendChild(btn);
        });
        tabsBar.appendChild(tabsGroup);

        var mobileCount = document.createElement('span');
        mobileCount.className = 'term-search-mobile-count';
        mobileCount.textContent = shownCount + (shownCount === 1 ? ' match' : ' matches');
        tabsBar.appendChild(mobileCount);

        results.innerHTML = '';

        /* Build ordered item list for current filter and paginate */
        var items = [];
        if (activeFilter === 'all' || activeFilter === 'notes') {
          matchedNotes.forEach(function (p) { items.push({ kind: 'notes', label: 'Notes', total: matchedNotes.length, data: p }); });
        }
        if (activeFilter === 'all' || activeFilter === 'categories') {
          matchedCats.forEach(function (c) { items.push({ kind: 'categories', label: 'Categories', total: matchedCats.length, data: c }); });
        }
        if (activeFilter === 'all' || activeFilter === 'tags') {
          matchedTags.forEach(function (tg) { items.push({ kind: 'tags', label: 'Tags', total: matchedTags.length, data: tg }); });
        }

        if (!items.length) {
          var emptyMsg = activeFilter === 'all'
            ? '> No notes, categories, or tags matched "' + q + '".'
            : '> No ' + activeFilter + ' matched "' + q + '".';
          var emptyP = document.createElement('p');
          emptyP.className = 'term-search-empty';
          emptyP.textContent = emptyMsg;
          results.appendChild(emptyP);
          renderPagination(1, 0);
          return;
        }

        var pageSize = PAGE_SIZE_BY_FILTER[activeFilter] || 6;
        var totalPages = Math.max(1, Math.ceil(items.length / pageSize));
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        var startIdx = (currentPage - 1) * pageSize;
        var pageSlice = items.slice(startIdx, startIdx + pageSize);

        var grouped = { notes: [], categories: [], tags: [] };
        pageSlice.forEach(function (entry) { grouped[entry.kind].push(entry.data); });

        if (grouped.notes.length) {
          results.appendChild(renderGroupSection(
            'Notes',
            matchedNotes.length,
            'notes',
            grouped.notes.map(function (p) { return renderNoteCard(p, bodyMap[normalizePath(p.url)], tokens, regex); })
          ));
        }
        if (grouped.categories.length) {
          results.appendChild(renderGroupSection(
            'Categories',
            matchedCats.length,
            'categories',
            grouped.categories.map(function (c) { return renderArchiveCard(c, 'category', regex); })
          ));
        }
        if (grouped.tags.length) {
          results.appendChild(renderGroupSection(
            'Tags',
            matchedTags.length,
            'tags',
            grouped.tags.map(function (tg) { return renderArchiveCard(tg, 'tag', regex); })
          ));
        }

        renderPagination(currentPage, totalPages);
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
          currentPage = 1;
          lastQuery = '';
          setTimeout(function () { updatePromptFindCommand('', 'all', 0); renderSearch(); }, 0);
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
        } else if (e.key === 'Escape' && (document.activeElement === input || (input.value || '').trim().length > 0)) {
          clearSearch(true);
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
