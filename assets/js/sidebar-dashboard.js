(function () {
  var CAT_CTX_KEY = 'cynj4x-cat-ctx';
  var MAX_VISIBLE_CAT_ROWS = 8;

  function normalizePath(p) {
    try { return decodeURIComponent(p || '/').replace(/\/+$/, '') || '/'; }
    catch (e) { return (p || '/').replace(/\/+$/, '') || '/'; }
  }

  function getCategoriesData() {
    var dataEl = document.getElementById('sidebar-categories-data');
    var data = { total: 0, homeUrl: '/', aboutUrl: '/about/', categories: [] };
    if (dataEl) {
      try { data = JSON.parse(dataEl.textContent); } catch (err) { console.error('Categories JSON parse error:', err); }
    }
    return data;
  }

  function getPostsData() {
    var postsEl = document.getElementById('sidebar-posts-data');
    if (!postsEl) return [];
    try { return JSON.parse(postsEl.textContent); }
    catch (err) { console.error('Posts JSON parse error:', err); return []; }
  }

  function resolveCategoryFromPath(catPath, catData) {
    var norm = normalizePath(catPath);
    var segments = norm.split('/').filter(Boolean);
    if (segments[0] !== 'categories' || segments.length < 2) return null;

    if (catData && Array.isArray(catData.categories)) {
      for (var i = 0; i < catData.categories.length; i++) {
        if (normalizePath(catData.categories[i].url) === norm) {
          return { name: catData.categories[i].name, url: norm };
        }
      }
    }

    return { name: decodeURIComponent(segments[segments.length - 1]).replace(/-/g, ' '), url: norm };
  }

  function postBelongsToCategory(postPath, catName) {
    var posts = getPostsData();
    if (!posts.length) return true;
    var lower = String(catName || '').toLowerCase();
    for (var i = 0; i < posts.length; i++) {
      if (normalizePath(posts[i].url) === postPath) {
        return Array.isArray(posts[i].categories) && posts[i].categories.some(function (c) {
          return String(c).toLowerCase() === lower;
        });
      }
    }
    return true;
  }

  function clearCategoryContext() {
    try { sessionStorage.removeItem(CAT_CTX_KEY); } catch (e) {}
  }

  function saveCategoryContext(catName, catUrl, postUrl) {
    try {
      sessionStorage.setItem(CAT_CTX_KEY, JSON.stringify({
        cat: catName,
        catUrl: normalizePath(catUrl),
        postUrl: normalizePath(postUrl)
      }));
    } catch (e) {}
  }

  function getPostCategoryContext(catData, currentPath) {
    var ref = document.referrer || '';
    if (ref) {
      try {
        var refUrl = new URL(ref);
        if (refUrl.origin === window.location.origin) {
          var refPath = normalizePath(refUrl.pathname);
          var fromCat = resolveCategoryFromPath(refPath, catData);
          if (fromCat && postBelongsToCategory(currentPath, fromCat.name)) {
            saveCategoryContext(fromCat.name, fromCat.url, currentPath);
            return fromCat;
          }
          if (refPath !== currentPath) {
            clearCategoryContext();
            return null;
          }
        }
      } catch (e) {}
    }

    try {
      var raw = sessionStorage.getItem(CAT_CTX_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && saved.cat && normalizePath(saved.postUrl) === currentPath && postBelongsToCategory(currentPath, saved.cat)) {
          return { name: saved.cat, url: normalizePath(saved.catUrl || '') };
        }
      }
    } catch (e) {}

    return null;
  }

  function buildCardMetaElement(post) {
    var meta = document.createElement('div');
    meta.className = 'post-meta flex-grow-1 d-flex';

    var primaryRow = document.createElement('div');
    primaryRow.className = 'card-meta-primary';

    var itemsWrap = document.createElement('div');
    itemsWrap.className = 'card-meta-items';

    /* Updated date if available, otherwise Created date */
    var hasUpdated = !!(post.updated && String(post.updated).trim());
    var datePiece = document.createElement('span');
    datePiece.className = 'card-meta-piece';

    var dateIcon = document.createElement('i');
    dateIcon.className = hasUpdated ? 'far fa-calendar-check fa-fw' : 'far fa-calendar fa-fw';
    datePiece.appendChild(dateIcon);

    if (hasUpdated) {
      var lbl = document.createElement('span');
      lbl.className = 'card-meta-date-label';
      lbl.textContent = 'Updated';
      datePiece.appendChild(lbl);
    }

    var timeEl = document.createElement('time');
    timeEl.className = 'card-meta-date-val';
    timeEl.textContent = hasUpdated ? post.updated : (post.date || '');
    datePiece.appendChild(timeEl);
    itemsWrap.appendChild(datePiece);

    if (Array.isArray(post.categories) && post.categories.length) {
      var catPiece = document.createElement('span');
      catPiece.className = 'card-meta-piece';
      var folderIcon = document.createElement('i');
      folderIcon.className = 'far fa-folder-open fa-fw';
      var catsSpan = document.createElement('span');
      catsSpan.className = 'categories';
      catsSpan.textContent = post.categories.join(', ');
      catPiece.appendChild(folderIcon);
      catPiece.appendChild(catsSpan);
      itemsWrap.appendChild(catPiece);
    }

    primaryRow.appendChild(itemsWrap);

    if (post.pin) {
      var pinWrap = document.createElement('div');
      pinWrap.className = 'pin ms-1';
      var pinIcon = document.createElement('i');
      pinIcon.className = 'fas fa-thumbtack fa-fw';
      pinWrap.appendChild(pinIcon);
      primaryRow.appendChild(pinWrap);
    }

    meta.appendChild(primaryRow);

    if (Array.isArray(post.tags) && post.tags.length) {
      var tagsRow = document.createElement('div');
      tagsRow.className = 'card-meta-tags';
      var tagIcon = document.createElement('i');
      tagIcon.className = 'fas fa-tags fa-fw card-meta-tags-icon';
      tagsRow.appendChild(tagIcon);

      post.tags.forEach(function (t) {
        var pill = document.createElement('span');
        pill.className = 'card-tag-pill';
        pill.textContent = '#' + String(t);
        tagsRow.appendChild(pill);
      });

      meta.appendChild(tagsRow);
    }

    return meta;
  }

  function bindCardSpotlight(card) {
    if (!card || card.getAttribute('data-fx-bound')) return;
    card.setAttribute('data-fx-bound', '1');
    card.addEventListener('mousemove', function (e) {
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
      card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
    }, { passive: true });
  }

  function enhanceHomepageCards() {
    var list = document.getElementById('post-list');
    if (!list) return;

    var allPosts = getPostsData();
    var byUrl = {};
    allPosts.forEach(function (p) { byUrl[normalizePath(p.url)] = p; });

    list.querySelectorAll('article.card-wrapper').forEach(function (card) {
      bindCardSpotlight(card);
      if (card.getAttribute('data-meta-enhanced')) return;

      var link = card.querySelector('a.post-preview');
      if (!link) return;

      var post = byUrl[normalizePath(link.getAttribute('href'))];
      if (!post) return;

      card.setAttribute('data-meta-enhanced', '1');
      var cardBody = card.querySelector('.card-body');
      if (!cardBody) return;

      var oldMeta = cardBody.querySelector('.post-meta');
      var newMeta = buildCardMetaElement(post);
      if (oldMeta) oldMeta.replaceWith(newMeta);
      else cardBody.appendChild(newMeta);
    });
  }

  function syncCategoryBoxHeight() {
    var list = document.querySelector('#sidebar-categories-box .sidebar-cat-list');
    if (!list) return;

    var items = list.querySelectorAll('.sidebar-cat-item');
    if (items.length <= MAX_VISIBLE_CAT_ROWS) {
      list.style.maxHeight = '';
      return;
    }

    var lastVisible = items[MAX_VISIBLE_CAT_ROWS - 1];
    var cs = window.getComputedStyle(list);
    var padBottom = parseFloat(cs.paddingBottom) || 0;
    var exactHeight = Math.ceil(lastVisible.offsetTop + lastVisible.offsetHeight + padBottom);
    if (exactHeight > 0) list.style.maxHeight = exactHeight + 'px';
  }

  function syncFixedPaginationLayout() {
    var nav = document.querySelector('nav[aria-label="Page Navigation"]');
    if (!nav) {
      document.body.classList.remove('has-fixed-pagination');
      return;
    }

    document.body.classList.add('has-fixed-pagination');
    var sidebar = document.getElementById('sidebar');
    if (sidebar && window.innerWidth >= 850) {
      var rect = sidebar.getBoundingClientRect();
      nav.style.left = Math.max(0, Math.round(rect.right)) + 'px';
    } else {
      nav.style.left = '0px';
    }
  }

  function renderTerminalPrompt(catData, currentPath, postCatCtx) {
    try {
      var breadcrumb = document.querySelector('#breadcrumb');
      if (!breadcrumb) return;

      var segments = currentPath.split('/').filter(Boolean);
      var aboutPath = catData && catData.aboutUrl ? normalizePath(catData.aboutUrl) : '/about';
      var isPost = !!document.querySelector('article:not(.card-wrapper) header .post-meta');
      var cmd = 'ls ~/write-ups/';

      if (isPost) {
        var titleEl = document.querySelector('article:not(.card-wrapper) header h1');
        var postTitle = titleEl ? titleEl.textContent.trim() : '';
        if (!postTitle && segments.length) {
          postTitle = decodeURIComponent(segments[segments.length - 1]).replace(/-/g, ' ');
        }
        if (postCatCtx && postCatCtx.name) {
          cmd = 'cat ~/write-ups/"' + postCatCtx.name + '"/"' + postTitle + '"';
        } else {
          cmd = 'cat ~/write-ups/"' + postTitle + '"';
        }
      } else if (currentPath === aboutPath) {
        cmd = 'whoami';
      } else if (segments[0] === 'categories' && segments.length >= 2) {
        var resolved = resolveCategoryFromPath(currentPath, catData);
        var catLabel = resolved ? resolved.name : decodeURIComponent(segments[segments.length - 1]).replace(/-/g, ' ');
        cmd = 'ls ~/write-ups/"' + catLabel + '"/';
      } else if (segments.length && !/^page\d+$/.test(segments[0])) {
        var section = decodeURIComponent(segments[segments.length - 1]).replace(/-/g, ' ');
        cmd = section.indexOf(' ') !== -1 ? 'cd ~/"' + section + '"' : 'cd ~/' + section;
      }

      breadcrumb.innerHTML =
        '<a href="/" class="term-prompt-user">0xCyNj4X@SOC</a>' +
        '<span class="term-prompt-sep">:</span>' +
        '<span class="term-prompt-path">~</span>' +
        '<span class="term-prompt-dollar">$</span>' +
        '<span class="term-prompt-cmd"></span>' +
        '<span class="term-cursor" aria-hidden="true"></span>';

      breadcrumb.querySelector('.term-prompt-cmd').textContent = cmd;
    } catch (e) {
      console.error('Terminal prompt error:', e);
    }
  }

  function renderCategoryAsHomepage(catData, currentPath) {
    var pageCat = document.getElementById('page-category');
    if (!pageCat || document.getElementById('post-list')) return;

    var allPosts = getPostsData();
    var resolvedCat = resolveCategoryFromPath(currentPath, catData);
    var catName = resolvedCat ? resolvedCat.name : '';

    if (!catName) {
      var h1 = pageCat.querySelector('h1');
      if (h1) {
        var clone = h1.cloneNode(true);
        clone.querySelectorAll('i, span').forEach(function (el) { el.remove(); });
        catName = clone.textContent.trim();
      }
    }

    if (!catName) {
      pageCat.style.opacity = '1';
      return;
    }

    var targetLower = catName.toLowerCase();
    var matched = allPosts.filter(function (post) {
      return Array.isArray(post.categories) && post.categories.some(function (c) {
        return String(c).toLowerCase() === targetLower;
      });
    });

    var pinned = matched.filter(function (p) { return p.pin; });
    var normal = matched.filter(function (p) { return !p.pin; });
    var ordered = pinned.concat(normal);

    var main = document.querySelector('#main-wrapper main');
    if (!main) return;

    var PER_PAGE = 5;
    var totalPages = Math.max(1, Math.ceil(ordered.length / PER_PAGE));

    function getRequestedPage() {
      try {
        var params = new URLSearchParams(window.location.search);
        var n = parseInt(params.get('page') || '1', 10);
        if (isNaN(n) || n < 1) return 1;
        return n > totalPages ? totalPages : n;
      } catch (e) { return 1; }
    }

    function createPostCard(post) {
      var art = document.createElement('article');
      art.className = 'card-wrapper card';
      art.setAttribute('data-meta-enhanced', '1');
      bindCardSpotlight(art);

      var link = document.createElement('a');
      link.href = post.url;
      link.className = 'post-preview row g-0 flex-md-row-reverse';

      function recordCatClick() { saveCategoryContext(catName, currentPath, post.url); }
      link.addEventListener('click', recordCatClick);
      link.addEventListener('auxclick', recordCatClick);

      var hasImage = !!(post.image && post.image.trim());
      if (hasImage) {
        var imgCol = document.createElement('div');
        imgCol.className = 'col-md-5';
        var imgWrap = document.createElement('div');
        imgWrap.className = 'preview-img';
        var img = document.createElement('img');
        img.src = post.image;
        img.alt = post.imageAlt || post.title;
        img.loading = 'lazy';
        imgWrap.appendChild(img);
        imgCol.appendChild(imgWrap);
        link.appendChild(imgCol);
      }

      var bodyCol = document.createElement('div');
      bodyCol.className = hasImage ? 'col-md-7' : 'col-md-12';

      var cardBody = document.createElement('div');
      cardBody.className = 'card-body d-flex flex-column';

      var title = document.createElement('h1');
      title.className = 'card-title my-2 mt-md-0';
      title.textContent = post.title;

      var descWrap = document.createElement('div');
      descWrap.className = 'card-text content mt-0 mb-3';
      var descP = document.createElement('p');
      descP.textContent = post.desc || '';
      descWrap.appendChild(descP);

      cardBody.appendChild(title);
      cardBody.appendChild(descWrap);
      cardBody.appendChild(buildCardMetaElement(post));
      bodyCol.appendChild(cardBody);
      link.appendChild(bodyCol);
      art.appendChild(link);
      return art;
    }

    function renderPage(pageNum, pushHistory) {
      main.innerHTML = '';

      var listEl = document.createElement('div');
      listEl.id = 'post-list';
      listEl.className = 'flex-grow-1 px-xl-1';

      var start = (pageNum - 1) * PER_PAGE;
      ordered.slice(start, start + PER_PAGE).forEach(function (post) {
        listEl.appendChild(createPostCard(post));
      });

      main.appendChild(listEl);

      if (totalPages > 1) {
        var navEl = document.createElement('nav');
        navEl.setAttribute('aria-label', 'Page Navigation');

        var ul = document.createElement('ul');
        ul.className = 'pagination align-items-center mt-4 mb-0';

        function addNavItem(label, targetPage, disabled, active, isIcon) {
          var li = document.createElement('li');
          li.className = 'page-item' + (disabled ? ' disabled' : '') + (active ? ' active' : '');

          var el = document.createElement(disabled || active ? 'span' : 'a');
          el.className = 'page-link';
          if (isIcon) el.innerHTML = label;
          else el.textContent = String(label);

          if (!disabled && !active) {
            el.href = targetPage === 1 ? window.location.pathname : (window.location.pathname + '?page=' + targetPage);
            el.addEventListener('click', function (e) {
              e.preventDefault();
              renderPage(targetPage, true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          }

          li.appendChild(el);
          ul.appendChild(li);
        }

        var winStart = totalPages <= 3 ? 1 : Math.max(1, Math.min(pageNum - 1, totalPages - 2));
        var winEnd = Math.min(totalPages, winStart + 2);

        addNavItem('<i class="fas fa-angle-left"></i>', pageNum - 1, pageNum <= 1, false, true);
        for (var p = winStart; p <= winEnd; p++) addNavItem(p, p, false, p === pageNum, false);
        addNavItem('<i class="fas fa-angle-right"></i>', pageNum + 1, pageNum >= totalPages, false, true);

        navEl.appendChild(ul);
        main.appendChild(navEl);
      }

      if (pushHistory && window.history && window.history.pushState) {
        var nextUrl = pageNum === 1 ? window.location.pathname : (window.location.pathname + '?page=' + pageNum);
        window.history.pushState({ page: pageNum }, '', nextUrl);
      }

      syncFixedPaginationLayout();
    }

    renderPage(getRequestedPage(), false);
    window.addEventListener('popstate', function () { renderPage(getRequestedPage(), false); });
  }

  function buildSidebarAndPageUI() {
    try {
      var titleEl = document.querySelector('#sidebar a.site-title');
      if (titleEl) {
        titleEl.textContent = '0xCyNj4X';
        titleEl.setAttribute('data-text', '0xCyNj4X');
        titleEl.classList.add('term-title-fx');
      }

      var data = getCategoriesData();
      var currentPath = normalizePath(window.location.pathname);
      var homePath = normalizePath(data.homeUrl);
      var aboutPath = normalizePath(data.aboutUrl);
      var isHomeOrPaginated = currentPath === homePath || /^\/page\d+$/.test(currentPath);
      var isCategoryView = !!document.getElementById('page-category') || /^\/categories\/.+/.test(currentPath);
      var isPost = !!document.querySelector('article:not(.card-wrapper) header .post-meta');

      if (isHomeOrPaginated || isCategoryView) document.body.classList.add('is-dashboard');
      else document.body.classList.remove('is-dashboard');

      if (isHomeOrPaginated) {
        clearCategoryContext();
        var homeList = document.getElementById('post-list');
        if (homeList && !homeList.getAttribute('data-home-ctx-bound')) {
          homeList.setAttribute('data-home-ctx-bound', '1');
          homeList.addEventListener('click', clearCategoryContext);
          homeList.addEventListener('auxclick', clearCategoryContext);
        }
      }

      var postCatCtx = isPost ? getPostCategoryContext(data, currentPath) : null;
      renderTerminalPrompt(data, currentPath, postCatCtx);

      var nav = document.querySelector('#sidebar nav');
      if (nav && !document.getElementById('sidebar-categories-box')) {
        var box = document.createElement('div');
        box.id = 'sidebar-categories-box';
        box.setAttribute('aria-label', 'Categories');

        var header = document.createElement('div');
        header.className = 'sidebar-cat-header';
        var headerTitle = document.createElement('span');
        headerTitle.textContent = 'Categories';
        var headerCount = document.createElement('span');
        headerCount.className = 'sidebar-cat-header-count';
        headerCount.textContent = '[' + (data.categories ? data.categories.length : 0) + ']';
        header.appendChild(headerTitle);
        header.appendChild(headerCount);

        var list = document.createElement('div');
        list.className = 'sidebar-cat-list';

        function makeCatRow(name, count, url, active) {
          var a = document.createElement('a');
          a.href = url;
          a.className = 'sidebar-cat-item' + (active ? ' is-active' : '');

          var left = document.createElement('span');
          left.className = 'sidebar-cat-name';
          var prefix = document.createElement('span');
          prefix.className = 'sidebar-cat-prefix';
          prefix.textContent = '>';
          left.appendChild(prefix);
          left.appendChild(document.createTextNode(name));

          var badge = document.createElement('span');
          badge.className = 'sidebar-cat-count';
          badge.textContent = '[' + count + ']';

          a.appendChild(left);
          a.appendChild(badge);
          return a;
        }

        list.appendChild(makeCatRow('All', data.total || 0, data.homeUrl || '/', isHomeOrPaginated));

        var cats = Array.isArray(data.categories) ? data.categories.slice() : [];
        cats.sort(function (a, b) {
          return String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' });
        });

        if (cats.length) {
          cats.forEach(function (cat) {
            var catPath = normalizePath(cat.url);
            var isActive = currentPath === catPath || (postCatCtx && (postCatCtx.url === catPath || String(postCatCtx.name).toLowerCase() === String(cat.name).toLowerCase()));
            list.appendChild(makeCatRow(cat.name, cat.count, cat.url, isActive));
          });
        } else {
          var empty = document.createElement('div');
          empty.className = 'sidebar-cat-empty';
          empty.textContent = 'No categories yet';
          list.appendChild(empty);
        }

        box.appendChild(header);
        box.appendChild(list);
        nav.appendChild(box);
      }

      syncCategoryBoxHeight();

      var activeCatItem = document.querySelector('#sidebar-categories-box .sidebar-cat-item.is-active');
      if (activeCatItem) {
        try { activeCatItem.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      }

      var bottom = document.querySelector('#sidebar .sidebar-bottom');
      if (bottom && !document.getElementById('sidebar-whoami')) {
        var whoami = document.createElement('a');
        whoami.id = 'sidebar-whoami';
        whoami.href = data.aboutUrl || '/about/';
        whoami.setAttribute('title', 'About 0xCyNj4X');
        if (currentPath === aboutPath) whoami.classList.add('is-active');
        whoami.innerHTML =
          '<span class="whoami-prompt">~$</span>' +
          '<span class="whoami-cmd">whoami</span>' +
          '<span class="whoami-cursor" aria-hidden="true"></span>';
        bottom.appendChild(whoami);
      }

      renderCategoryAsHomepage(data, currentPath);
      enhanceHomepageCards();
      syncFixedPaginationLayout();
    } catch (e) {
      console.error('Sidebar/Category UI error:', e);
    }
  }

  if (document.readyState !== 'loading') buildSidebarAndPageUI();
  else document.addEventListener('DOMContentLoaded', buildSidebarAndPageUI);

  window.addEventListener('load', function () {
    buildSidebarAndPageUI();
    syncCategoryBoxHeight();
    syncFixedPaginationLayout();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncCategoryBoxHeight);
  }

  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      var currentPath = normalizePath(window.location.pathname);
      var data = getCategoriesData();
      var homePath = normalizePath(data.homeUrl);
      if (currentPath === homePath || /^\/page\d+$/.test(currentPath)) clearCategoryContext();
    }
    syncCategoryBoxHeight();
    syncFixedPaginationLayout();
  });

  window.addEventListener('resize', function () {
    syncCategoryBoxHeight();
    syncFixedPaginationLayout();
  }, { passive: true });
})();
