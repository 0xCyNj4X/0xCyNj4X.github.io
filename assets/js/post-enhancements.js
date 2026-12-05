(function () {
  function getNonCodeText(node) {
    var clone = node.cloneNode(true);
    clone.querySelectorAll('code, pre, kbd, script, style').forEach(function (el) { el.remove(); });
    return clone.textContent || '';
  }

  function countMarkers(text) {
    var m = text.match(/%%/g);
    return m ? m.length : 0;
  }

  function getTextNodes(el) {
    var list = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) {
      if (!n.parentElement || !n.parentElement.closest('code, pre, kbd, script, style')) {
        if (n.nodeValue && n.nodeValue.trim() !== '') list.push(n);
      }
    }
    return list;
  }

  function stripEdgeMarkers(el, fromEnd) {
    var nodes = getTextNodes(el);
    if (!nodes.length) return;
    var target = fromEnd ? nodes[nodes.length - 1] : nodes[0];
    target.nodeValue = fromEnd
      ? target.nodeValue.replace(/\s?%%\s*$/, '')
      : target.nodeValue.replace(/^\s*%%\s?/, '');
  }

  function isVisuallyEmpty(el) {
    return el.textContent.trim() === '' && !el.querySelector('img, svg, iframe, video, hr');
  }

  function renderSpoilersAndUnderlines() {
    try {
      var content = document.querySelector('article:not(.card-wrapper) .content');
      if (!content || content.getAttribute('data-spoilers-ready')) return;
      content.setAttribute('data-spoilers-ready', '1');

      /* Pass 1: Multi-paragraph / block spoilers delimited by %% ... %% */
      var children = Array.prototype.slice.call(content.children);
      for (var i = 0; i < children.length; i++) {
        var startEl = children[i];
        if (startEl.tagName !== 'P') continue;
        var startTxt = getNonCodeText(startEl).trim();
        if (startTxt.indexOf('%%') === 0 && countMarkers(startTxt) % 2 === 1) {
          var endIdx = -1;
          for (var j = i + 1; j < children.length; j++) {
            var endTxt = getNonCodeText(children[j]).trim();
            if (endTxt.slice(-2) === '%%' && countMarkers(endTxt) % 2 === 1) {
              endIdx = j;
              break;
            }
          }

          if (endIdx !== -1) {
            var block = document.createElement('div');
            block.className = 'term-spoiler term-spoiler-block';
            block.setAttribute('tabindex', '0');
            block.setAttribute('role', 'button');
            block.setAttribute('aria-label', 'Reveal spoiler');

            var badge = document.createElement('span');
            badge.className = 'term-spoiler-badge';
            badge.textContent = '[ SPOILER · CLICK TO REVEAL ]';

            var hideBtn = document.createElement('button');
            hideBtn.type = 'button';
            hideBtn.className = 'term-spoiler-hide';
            hideBtn.textContent = '[hide]';

            var inner = document.createElement('div');
            inner.className = 'term-spoiler-inner';

            block.appendChild(badge);
            block.appendChild(hideBtn);
            block.appendChild(inner);
            content.insertBefore(block, startEl);

            for (var k = i; k <= endIdx; k++) {
              var item = children[k];
              if (k === i) stripEdgeMarkers(item, false);
              if (k === endIdx) stripEdgeMarkers(item, true);
              if (isVisuallyEmpty(item)) item.remove();
              else inner.appendChild(item);
            }

            i = endIdx;
          }
        }
      }

      /* Pass 2: Inline & single-paragraph spoilers */
      content.querySelectorAll('p, li, td, th, blockquote').forEach(function (el) {
        if (!el.isConnected || getNonCodeText(el).indexOf('%%') === -1) return;

        var saved = [];
        var tmp = el.cloneNode(true);
        tmp.querySelectorAll('code, pre, kbd, script, style, img, svg, .term-spoiler').forEach(function (node) {
          var idx = saved.length;
          saved.push(node.outerHTML);
          node.parentNode.replaceChild(document.createTextNode('__SPTOKEN_' + idx + '__'), node);
        });

        var html = tmp.innerHTML;
        if (html.indexOf('%%') === -1) return;

        var replaced = html.replace(/%%([\s\S]+?)%%/g, function (_, innerHtml) {
          return '<span class="term-spoiler term-spoiler-inline" tabindex="0" role="button" aria-label="Reveal spoiler"><span class="term-spoiler-text">' + innerHtml + '</span></span>';
        });

        if (replaced !== html) {
          el.innerHTML = replaced.replace(/__SPTOKEN_(\d+)__/g, function (_, n) { return saved[parseInt(n, 10)]; });
        }
      });

      /* Pass 3: Convert Pages CMS ++underline++ syntax to <u> (skipping code blocks & C++) */
      content.querySelectorAll('p, li, td, th, blockquote, h1, h2, h3, h4, h5, h6').forEach(function (el) {
        if (!el.isConnected || getNonCodeText(el).indexOf('++') === -1) return;

        var saved = [];
        var tmp = el.cloneNode(true);
        tmp.querySelectorAll('code, pre, kbd, script, style, img, svg').forEach(function (node) {
          var idx = saved.length;
          saved.push(node.outerHTML);
          node.parentNode.replaceChild(document.createTextNode('__ULTOKEN_' + idx + '__'), node);
        });

        var html = tmp.innerHTML;
        if (html.indexOf('++') === -1) return;

        var replaced = html.replace(/(^|[^\w+])\+\+([^\s+]|[^\s+][\s\S]*?[^\s+])\+\+(?![\w+])/g, function (_, prefix, innerHtml) {
          return prefix + '<u class="term-underline">' + innerHtml + '</u>';
        });

        if (replaced !== html) {
          el.innerHTML = replaced.replace(/__ULTOKEN_(\d+)__/g, function (_, n) { return saved[parseInt(n, 10)]; });
        }
      });

      content.addEventListener('click', function (e) {
        var hideBtn = e.target.closest('.term-spoiler-hide');
        if (hideBtn) {
          e.stopPropagation();
          var parentBlock = hideBtn.closest('.term-spoiler-block');
          if (parentBlock) parentBlock.classList.remove('is-revealed');
          return;
        }

        var spoiler = e.target.closest('.term-spoiler');
        if (spoiler && !spoiler.classList.contains('is-revealed')) {
          e.preventDefault();
          spoiler.classList.add('is-revealed');
        }
      });

      content.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var spoiler = e.target.closest('.term-spoiler');
        if (spoiler && !spoiler.classList.contains('is-revealed')) {
          e.preventDefault();
          spoiler.classList.add('is-revealed');
        }
      });
    } catch (e) {
      console.error('Spoiler/underline render error:', e);
    }
  }

  if (document.readyState !== 'loading') renderSpoilersAndUnderlines();
  else document.addEventListener('DOMContentLoaded', renderSpoilersAndUnderlines);
  window.addEventListener('load', renderSpoilersAndUnderlines);
})();

(function () {
  function renderAltCaptions() {
    try {
      document.querySelectorAll('article:not(.card-wrapper) .content img[alt]').forEach(function (img) {
        var text = (img.getAttribute('alt') || '').trim();
        if (!text || img.closest('header')) return;

        var target = img.closest('a.popup, a.img-link') || img;
        var next = target.nextElementSibling;
        if (next && (next.tagName === 'EM' || next.classList.contains('auto-img-caption'))) return;

        var caption = document.createElement('span');
        caption.className = 'auto-img-caption';
        caption.textContent = text;
        target.insertAdjacentElement('afterend', caption);
      });
    } catch (e) {
      console.error('Caption error:', e);
    }
  }

  document.addEventListener('DOMContentLoaded', renderAltCaptions);
  window.addEventListener('load', renderAltCaptions);
})();

(function () {
  var triggered = false;
  var observer = null;

  function launchConfetti() {
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '2147483647';
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var viewW = canvas.clientWidth || window.innerWidth || document.documentElement.clientWidth;
    var viewH = canvas.clientHeight || window.innerHeight || document.documentElement.clientHeight;
    function resize() {
      viewW = canvas.clientWidth || window.innerWidth || document.documentElement.clientWidth;
      viewH = canvas.clientHeight || window.innerHeight || document.documentElement.clientHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    var colors = ['#4ade80', '#86efac', '#22d3ee', '#facc15', '#f472b6', '#e5e7eb'];
    var particles = [];

    function spawnBurst(originX, baseAngle, spread, count) {
      for (var i = 0; i < count; i++) {
        var angle = baseAngle + (Math.random() - 0.5) * spread;
        var speed = 9 + Math.random() * 11;
        particles.push({
          x: originX,
          y: viewH - 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 5 + Math.random() * 5,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: (Math.random() - 0.5) * 0.25,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: 0.008 + Math.random() * 0.007
        });
      }
    }

    spawnBurst(viewW * 0.18, -Math.PI / 3, 0.75, 36);
    spawnBurst(viewW * 0.82, -2 * Math.PI / 3, 0.75, 36);
    spawnBurst(viewW * 0.5, -Math.PI / 2, 1.0, 28);

    function frame() {
      ctx.clearRect(0, 0, viewW, viewH);
      var alive = false;

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.34;
        p.x += p.vx;
        p.y += p.vy;
        p.tilt += p.tiltSpeed;
        p.alpha -= p.decay;

        if (p.alpha > 0.02 && p.y < viewH + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.tilt);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
          ctx.restore();
        }
      }

      if (alive) {
        requestAnimationFrame(frame);
      } else {
        window.removeEventListener('resize', resize);
        canvas.remove();
      }
    }

    requestAnimationFrame(frame);
  }

  function initEndOfPostConfetti() {
    if (triggered) return;
    var postMeta = document.querySelector('article:not(.card-wrapper) header .post-meta');
    var content = document.querySelector('article:not(.card-wrapper) .content');
    if (!postMeta || !content) return;

    var sentinel = content.querySelector('.end-of-post-sentinel');
    if (!sentinel) {
      sentinel = document.createElement('span');
      sentinel.className = 'end-of-post-sentinel';
      sentinel.setAttribute('aria-hidden', 'true');
      sentinel.style.display = 'block';
      sentinel.style.height = '1px';
      content.appendChild(sentinel);
    }

    function triggerOnce() {
      if (triggered) return;
      triggered = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      window.removeEventListener('scroll', checkScrollEnd);
      window.removeEventListener('touchend', checkScrollEnd);
      window.removeEventListener('resize', checkScrollEnd);
      launchConfetti();
    }

    function checkScrollEnd() {
      if (triggered) return;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      if (document.readyState !== 'complete' && scrollY < 20) return;

      var rect = sentinel.getBoundingClientRect();
      var atBottom = (scrollY + vh >= document.documentElement.scrollHeight - 24);
      if (rect.top <= vh - 10 || atBottom) {
        triggerOnce();
      }
    }

    function startObserver() {
      if (triggered || !('IntersectionObserver' in window) || observer) return;
      observer = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            triggerOnce();
            break;
          }
        }
      }, { rootMargin: '0px', threshold: 0 });
      observer.observe(sentinel);
      checkScrollEnd();
    }

    if (document.readyState === 'complete') startObserver();
    else window.addEventListener('load', startObserver);

    window.addEventListener('scroll', checkScrollEnd, { passive: true });
    window.addEventListener('touchend', checkScrollEnd, { passive: true });
    window.addEventListener('resize', checkScrollEnd, { passive: true });
  }

  if (document.readyState !== 'loading') initEndOfPostConfetti();
  else document.addEventListener('DOMContentLoaded', initEndOfPostConfetti);
})();
