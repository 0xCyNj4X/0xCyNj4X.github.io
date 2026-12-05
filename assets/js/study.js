(function () {
  function celebrate() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '2147483647';
    document.body.appendChild(canvas);

    var ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth || 800;
    var h = window.innerHeight || 600;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var colors = ['#4ade80', '#22c55e', '#86efac', '#22d3ee', '#facc15', '#f8fafc'];
    var parts = [];
    for (var i = 0; i < 90; i++) {
      var fromLeft = i < 45;
      var angle = (fromLeft ? -0.35 : -0.65) * Math.PI + (Math.random() - 0.5) * 0.7;
      var spd = 9 + Math.random() * 11;
      parts.push({
        x: fromLeft ? w * 0.2 : w * 0.8,
        y: h - 10,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[i % colors.length],
        alpha: 1
      });
    }

    function step() {
      ctx.clearRect(0, 0, w, h);
      var alive = false;
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.24;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        p.alpha -= 0.0065;
        if (p.alpha > 0.02 && p.y < h + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }
      if (alive) requestAnimationFrame(step);
      else canvas.remove();
    }
    requestAnimationFrame(step);
  }

  function shuffleCopy(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function hydrateHubCards() {
    document.querySelectorAll('.study-hub-card').forEach(function (card) {
      var kind = card.getAttribute('data-study-kind');
      var url = card.getAttribute('data-study-url');
      var total = parseInt(card.getAttribute('data-total-items') || '0', 10);
      var progEl = card.querySelector('[data-study-progress]');
      if (!kind || !url || !progEl) return;

      try {
        if (kind === 'flashcard') {
          var rawDeck = localStorage.getItem('cynj4x-deck:' + url);
          if (rawDeck) {
            var known = JSON.parse(rawDeck) || [];
            if (Array.isArray(known) && total > 0) {
              progEl.textContent = known.length + ' / ' + total + ' mastered';
              if (known.length >= total) progEl.classList.add('is-done');
            }
          }
        } else if (kind === 'quiz') {
          var rawQuiz = localStorage.getItem('cynj4x-quiz:' + url);
          if (rawQuiz) {
            var best = JSON.parse(rawQuiz);
            if (best && typeof best.pct === 'number') {
              progEl.textContent = 'Best: ' + best.pct + '%';
              if (best.passed) progEl.classList.add('is-done');
            }
          }
        }
      } catch (e) {}
    });
  }

  function initFlashcardPlayer(payload, root) {
    var rawCards = Array.isArray(payload.cards) ? payload.cards : [];
    if (!rawCards.length) {
      root.innerHTML = '<div class="study-empty">This deck has no cards yet. Add cards in Pages CMS under <strong>Flashcards</strong>.</div>';
      return;
    }

    var cards = rawCards.map(function (c, i) {
      return { id: i, front: c.front || '', back: c.back || '', hint: c.hint || '' };
    });

    var storageKey = 'cynj4x-deck:' + payload.url;
    var masteredSet = new Set();
    try {
      var saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) saved.forEach(function (id) { masteredSet.add(id); });
    } catch (e) {}

    var state = {
      order: cards.slice(),
      filterMissed: false,
      shuffled: false,
      idx: 0,
      flipped: false,
      showHint: false,
      celebrated: masteredSet.size >= cards.length
    };

    function saveMastered() {
      try { localStorage.setItem(storageKey, JSON.stringify(Array.from(masteredSet))); } catch (e) {}
    }

    function activeCards() {
      var pool = state.filterMissed
        ? state.order.filter(function (c) { return !masteredSet.has(c.id); })
        : state.order;
      return pool;
    }

    function render() {
      var pool = activeCards();
      if (state.idx >= pool.length) state.idx = Math.max(0, pool.length - 1);
      var pct = cards.length ? Math.round((masteredSet.size / cards.length) * 100) : 0;

      root.innerHTML = '';

      var toolbar = document.createElement('div');
      toolbar.className = 'study-toolbar';
      toolbar.innerHTML =
        '<div class="study-stats">' +
          '<span>Mastered: <strong>' + masteredSet.size + ' / ' + cards.length + '</strong> (' + pct + '%)</span>' +
          '<span>Card: <strong>' + (pool.length ? (state.idx + 1) : 0) + ' / ' + pool.length + '</strong></span>' +
        '</div>' +
        '<div class="study-actions">' +
          '<button type="button" class="study-btn' + (!state.filterMissed ? ' is-active' : '') + '" data-fc-act="all">All</button>' +
          '<button type="button" class="study-btn' + (state.filterMissed ? ' is-active' : '') + '" data-fc-act="missed">Needs Review [' + (cards.length - masteredSet.size) + ']</button>' +
          '<button type="button" class="study-btn' + (state.shuffled ? ' is-active' : '') + '" data-fc-act="shuffle"><i class="fas fa-shuffle"></i> Shuffle</button>' +
          '<button type="button" class="study-btn study-btn-danger" data-fc-act="reset"><i class="fas fa-rotate-left"></i> Reset</button>' +
        '</div>';
      root.appendChild(toolbar);

      var track = document.createElement('div');
      track.className = 'study-progress-track';
      var fill = document.createElement('div');
      fill.className = 'study-progress-fill';
      fill.style.width = pct + '%';
      track.appendChild(fill);
      root.appendChild(track);

      if (!pool.length) {
        var doneBox = document.createElement('div');
        doneBox.className = 'study-empty';
        doneBox.innerHTML = '<strong>All cards mastered!</strong> Switch to <em>All</em> or click <em>Reset</em> to study again.';
        root.appendChild(doneBox);
      } else {
        var card = pool[state.idx];
        var isKnown = masteredSet.has(card.id);

        var stage = document.createElement('div');
        stage.className = 'fc-stage';

        var cardEl = document.createElement('div');
        cardEl.className = 'fc-card' + (state.flipped ? ' is-flipped' : '');
        cardEl.setAttribute('tabindex', '0');
        cardEl.setAttribute('role', 'button');
        cardEl.setAttribute('aria-label', state.flipped ? 'Flashcard answer. Click to flip back.' : 'Flashcard question. Click to flip.');

        var frontFace = document.createElement('div');
        frontFace.className = 'fc-face fc-face-front';
        frontFace.innerHTML =
          '<div class="fc-face-header"><span>FRONT · QUESTION</span><span class="fc-face-status">' + (isKnown ? '✓ Mastered' : 'Learning') + '</span></div>' +
          '<div class="fc-face-body"></div>' +
          '<div class="fc-face-footer"><span>Click card or press Space to flip</span><span>#' + (card.id + 1) + '</span></div>';
        frontFace.querySelector('.fc-face-body').textContent = card.front;

        if (card.hint && state.showHint) {
          var hintDiv = document.createElement('div');
          hintDiv.className = 'fc-hint-box';
          hintDiv.textContent = 'Hint: ' + card.hint;
          frontFace.querySelector('.fc-face-body').appendChild(hintDiv);
        }

        var backFace = document.createElement('div');
        backFace.className = 'fc-face fc-face-back';
        backFace.innerHTML =
          '<div class="fc-face-header"><span>BACK · ANSWER</span><span class="fc-face-status">' + (isKnown ? '✓ Mastered' : 'Learning') + '</span></div>' +
          '<div class="fc-face-body"></div>' +
          '<div class="fc-face-footer"><span>Click card or press Space to flip back</span><span>#' + (card.id + 1) + '</span></div>';
        backFace.querySelector('.fc-face-body').textContent = card.back;

        cardEl.appendChild(frontFace);
        cardEl.appendChild(backFace);
        cardEl.addEventListener('click', function () {
          state.flipped = !state.flipped;
          cardEl.classList.toggle('is-flipped', state.flipped);
        });
        stage.appendChild(cardEl);
        root.appendChild(stage);

        var controls = document.createElement('div');
        controls.className = 'fc-controls';

        var leftGrp = document.createElement('div');
        leftGrp.className = 'fc-controls-group';
        leftGrp.innerHTML =
          '<button type="button" class="study-btn" data-fc-act="prev"' + (state.idx <= 0 ? ' disabled' : '') + '><i class="fas fa-arrow-left"></i> Prev</button>' +
          '<button type="button" class="study-btn" data-fc-act="flip"><i class="fas fa-rotate"></i> Flip</button>' +
          (card.hint ? '<button type="button" class="study-btn' + (state.showHint ? ' is-active' : '') + '" data-fc-act="hint"><i class="far fa-lightbulb"></i> Hint</button>' : '') +
          '<button type="button" class="study-btn" data-fc-act="next"' + (state.idx >= pool.length - 1 ? ' disabled' : '') + '>Next <i class="fas fa-arrow-right"></i></button>';

        var rightGrp = document.createElement('div');
        rightGrp.className = 'fc-controls-group';
        rightGrp.innerHTML =
          '<button type="button" class="study-btn" data-fc-act="again"><i class="fas fa-clock-rotate-left"></i> Review Again</button>' +
          '<button type="button" class="study-btn study-btn-primary" data-fc-act="gotit"><i class="fas fa-check"></i> Got It</button>';

        controls.appendChild(leftGrp);
        controls.appendChild(rightGrp);
        root.appendChild(controls);
      }

      root.querySelectorAll('[data-fc-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-fc-act');
          var curPool = activeCards();
          var curCard = curPool[state.idx];

          if (act === 'all') {
            state.filterMissed = false;
            state.idx = 0;
            state.flipped = false;
            state.showHint = false;
          } else if (act === 'missed') {
            state.filterMissed = true;
            state.idx = 0;
            state.flipped = false;
            state.showHint = false;
          } else if (act === 'shuffle') {
            state.shuffled = !state.shuffled;
            state.order = state.shuffled ? shuffleCopy(cards) : cards.slice();
            state.idx = 0;
            state.flipped = false;
            state.showHint = false;
          } else if (act === 'reset') {
            masteredSet.clear();
            state.celebrated = false;
            state.filterMissed = false;
            state.idx = 0;
            state.flipped = false;
            state.showHint = false;
            saveMastered();
          } else if (act === 'prev' && state.idx > 0) {
            state.idx -= 1;
            state.flipped = false;
            state.showHint = false;
          } else if (act === 'next' && state.idx < curPool.length - 1) {
            state.idx += 1;
            state.flipped = false;
            state.showHint = false;
          } else if (act === 'flip') {
            state.flipped = !state.flipped;
          } else if (act === 'hint') {
            state.showHint = !state.showHint;
          } else if (act === 'gotit' && curCard) {
            masteredSet.add(curCard.id);
            saveMastered();
            state.flipped = false;
            state.showHint = false;
            if (!state.celebrated && masteredSet.size >= cards.length) {
              state.celebrated = true;
              celebrate();
            }
            if (!state.filterMissed && state.idx < curPool.length - 1) state.idx += 1;
          } else if (act === 'again' && curCard) {
            masteredSet.delete(curCard.id);
            saveMastered();
            state.flipped = false;
            state.showHint = false;
            if (state.idx < curPool.length - 1) state.idx += 1;
          }

          render();
        });
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        state.flipped = !state.flipped;
        render();
      } else if (e.key === 'ArrowRight') {
        var poolR = activeCards();
        if (state.idx < poolR.length - 1) { state.idx += 1; state.flipped = false; state.showHint = false; render(); }
      } else if (e.key === 'ArrowLeft') {
        if (state.idx > 0) { state.idx -= 1; state.flipped = false; state.showHint = false; render(); }
      }
    });

    render();
  }

  function initQuizPlayer(payload, root) {
    var rawQs = Array.isArray(payload.questions) ? payload.questions : [];
    if (!rawQs.length) {
      root.innerHTML = '<div class="study-empty">This quiz has no questions yet. Add questions in Pages CMS under <strong>Quizzes</strong>.</div>';
      return;
    }

    var questions = rawQs.map(function (q, i) {
      var opts = Array.isArray(q.options) ? q.options : [];
      var cIdx = parseInt(q.correct_index, 10);
      if (isNaN(cIdx) || cIdx < 1 || cIdx > opts.length) cIdx = 1;
      return {
        id: i,
        question: q.question || '',
        options: opts,
        correctZeroIdx: cIdx - 1,
        explanation: q.explanation || ''
      };
    });

    var timeLimitSec = Math.max(0, (parseInt(payload.timeLimit, 10) || 0) * 60);
    var passScore = parseInt(payload.passScore, 10) || 70;
    var storageKey = 'cynj4x-quiz:' + payload.url;
    var timerHandle = null;

    var state = {
      order: questions.slice(),
      shuffled: false,
      idx: 0,
      answers: {},
      finished: false,
      remainingSec: timeLimitSec
    };

    function stopTimer() {
      if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
    }

    function formatClock(sec) {
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s));
    }

    function startTimer() {
      stopTimer();
      if (!timeLimitSec || state.finished) return;
      timerHandle = setInterval(function () {
        if (state.finished) { stopTimer(); return; }
        state.remainingSec = Math.max(0, state.remainingSec - 1);
        var tEl = root.querySelector('[data-qz-timer]');
        if (tEl) {
          tEl.textContent = formatClock(state.remainingSec);
          tEl.classList.toggle('is-warning', state.remainingSec <= 30);
        }
        if (state.remainingSec <= 0) {
          finishQuiz();
        }
      }, 1000);
    }

    function finishQuiz() {
      state.finished = true;
      stopTimer();
      var correctCount = 0;
      state.order.forEach(function (q) {
        if (state.answers[q.id] === q.correctZeroIdx) correctCount += 1;
      });
      var pct = state.order.length ? Math.round((correctCount / state.order.length) * 100) : 0;
      var passed = pct >= passScore;
      try {
        var prev = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (!prev || pct >= (prev.pct || 0)) {
          localStorage.setItem(storageKey, JSON.stringify({ pct: pct, passed: passed }));
        }
      } catch (e) {}
      if (passed) celebrate();
      render();
    }

    function render() {
      root.innerHTML = '';

      var answeredCount = Object.keys(state.answers).length;
      var toolbar = document.createElement('div');
      toolbar.className = 'study-toolbar';
      toolbar.innerHTML =
        '<div class="study-stats">' +
          '<span>Answered: <strong>' + answeredCount + ' / ' + state.order.length + '</strong></span>' +
          '<span>Passing: <strong>' + passScore + '%</strong></span>' +
          (timeLimitSec ? '<span class="qz-timer' + (state.remainingSec <= 30 ? ' is-warning' : '') + '"><i class="far fa-clock"></i> <strong data-qz-timer>' + formatClock(state.remainingSec) + '</strong></span>' : '') +
        '</div>' +
        '<div class="study-actions">' +
          '<button type="button" class="study-btn' + (state.shuffled ? ' is-active' : '') + '" data-qz-act="shuffle"><i class="fas fa-shuffle"></i> Shuffle</button>' +
          '<button type="button" class="study-btn study-btn-danger" data-qz-act="restart"><i class="fas fa-rotate-left"></i> Restart</button>' +
        '</div>';
      root.appendChild(toolbar);

      var track = document.createElement('div');
      track.className = 'study-progress-track';
      var fill = document.createElement('div');
      fill.className = 'study-progress-fill';
      fill.style.width = (state.finished ? 100 : Math.round((answeredCount / state.order.length) * 100)) + '%';
      track.appendChild(fill);
      root.appendChild(track);

      if (state.finished) {
        var correctCount = 0;
        state.order.forEach(function (q) {
          if (state.answers[q.id] === q.correctZeroIdx) correctCount += 1;
        });
        var pct = state.order.length ? Math.round((correctCount / state.order.length) * 100) : 0;
        var passed = pct >= passScore;

        var res = document.createElement('div');
        res.className = 'qz-results';
        res.innerHTML =
          '<div class="qz-score-banner">' +
            '<div>' +
              '<div class="qz-score-big">' + pct + '%</div>' +
              '<div class="mt-2" style="font-size:0.86rem;color:var(--t-text-muted);">Score: ' + correctCount + ' of ' + state.order.length + ' correct (Pass threshold: ' + passScore + '%)</div>' +
            '</div>' +
            '<span class="qz-status-pill ' + (passed ? 'is-pass' : 'is-fail') + '">' +
              (passed ? '<i class="fas fa-check-circle"></i> PASSED' : '<i class="fas fa-times-circle"></i> NEEDS REVIEW') +
            '</span>' +
          '</div>';

        var reviewList = document.createElement('div');
        reviewList.className = 'qz-review-list';
        state.order.forEach(function (q, i) {
          var chosen = state.answers[q.id];
          var isRight = chosen === q.correctZeroIdx;
          var item = document.createElement('div');
          item.className = 'qz-review-item ' + (isRight ? 'is-right' : 'is-wrong');

          var qTitle = document.createElement('div');
          qTitle.style.fontWeight = '700';
          qTitle.style.marginBottom = '0.35rem';
          qTitle.textContent = (i + 1) + '. ' + q.question;
          item.appendChild(qTitle);

          var ansLine = document.createElement('div');
          ansLine.textContent = 'Your answer: ' + (typeof chosen === 'number' && q.options[chosen] !== undefined ? q.options[chosen] : 'Unanswered') +
            (!isRight ? '  ·  Correct: ' + (q.options[q.correctZeroIdx] || '') : ' ✓');
          item.appendChild(ansLine);

          if (q.explanation) {
            var expLine = document.createElement('div');
            expLine.style.marginTop = '0.3rem';
            expLine.style.color = 'var(--t-text-muted)';
            expLine.textContent = q.explanation;
            item.appendChild(expLine);
          }

          reviewList.appendChild(item);
        });
        res.appendChild(reviewList);

        var retakeBtn = document.createElement('button');
        retakeBtn.type = 'button';
        retakeBtn.className = 'study-btn study-btn-primary';
        retakeBtn.setAttribute('data-qz-act', 'restart');
        retakeBtn.innerHTML = '<i class="fas fa-rotate-left"></i> Retake Quiz';
        res.appendChild(retakeBtn);
        root.appendChild(res);
      } else {
        var q = state.order[state.idx];
        var selected = state.answers[q.id];
        var isAnswered = typeof selected === 'number';

        var card = document.createElement('div');
        card.className = 'qz-card';

        var qHead = document.createElement('div');
        qHead.className = 'qz-question-header';
        qHead.innerHTML = '<span>Question ' + (state.idx + 1) + ' of ' + state.order.length + '</span>';
        card.appendChild(qHead);

        var qText = document.createElement('p');
        qText.className = 'qz-question-text';
        qText.textContent = q.question;
        card.appendChild(qText);

        var optsWrap = document.createElement('div');
        optsWrap.className = 'qz-options';
        var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

        q.options.forEach(function (optText, optIdx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'qz-option';
          btn.disabled = isAnswered;

          if (isAnswered) {
            if (optIdx === q.correctZeroIdx) btn.classList.add('is-correct');
            else if (optIdx === selected) btn.classList.add('is-wrong');
          }

          var k = document.createElement('span');
          k.className = 'qz-option-key';
          k.textContent = letters[optIdx] || String(optIdx + 1);

          var t = document.createElement('span');
          t.className = 'qz-option-text';
          t.textContent = optText;

          btn.appendChild(k);
          btn.appendChild(t);
          btn.addEventListener('click', function () {
            if (typeof state.answers[q.id] === 'number') return;
            state.answers[q.id] = optIdx;
            render();
          });
          optsWrap.appendChild(btn);
        });
        card.appendChild(optsWrap);

        if (isAnswered && q.explanation) {
          var exp = document.createElement('div');
          exp.className = 'qz-explanation';
          var expLbl = document.createElement('span');
          expLbl.className = 'qz-explanation-label';
          expLbl.textContent = selected === q.correctZeroIdx ? '✓ Correct · Explanation' : '✗ Explanation';
          exp.appendChild(expLbl);
          exp.appendChild(document.createTextNode(q.explanation));
          card.appendChild(exp);
        }

        if (isAnswered) {
          var footer = document.createElement('div');
          footer.className = 'qz-card-footer';
          var isLast = state.idx >= state.order.length - 1;
          var nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'study-btn study-btn-primary';
          nextBtn.innerHTML = isLast ? 'View Results <i class="fas fa-arrow-right"></i>' : 'Next Question <i class="fas fa-arrow-right"></i>';
          nextBtn.addEventListener('click', function () {
            if (isLast) finishQuiz();
            else { state.idx += 1; render(); }
          });
          footer.appendChild(nextBtn);
          card.appendChild(footer);
        }

        root.appendChild(card);
      }

      root.querySelectorAll('[data-qz-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-qz-act');
          if (act === 'shuffle') {
            state.shuffled = !state.shuffled;
            state.order = state.shuffled ? shuffleCopy(questions) : questions.slice();
            state.idx = 0;
            state.answers = {};
            state.finished = false;
            state.remainingSec = timeLimitSec;
            startTimer();
            render();
          } else if (act === 'restart') {
            state.idx = 0;
            state.answers = {};
            state.finished = false;
            state.remainingSec = timeLimitSec;
            startTimer();
            render();
          }
        });
      });
    }

    startTimer();
    render();
  }

  function boot() {
    try {
      hydrateHubCards();
      var payloadEl = document.getElementById('study-payload');
      if (!payloadEl) return;
      var payload = JSON.parse(payloadEl.textContent);
      if (!payload) return;

      if (payload.kind === 'flashcard') {
        var fcRoot = document.getElementById('study-player-root');
        if (fcRoot) initFlashcardPlayer(payload, fcRoot);
      } else if (payload.kind === 'quiz') {
        var qzRoot = document.getElementById('study-quiz-root');
        if (qzRoot) initQuizPlayer(payload, qzRoot);
      }
    } catch (e) {
      console.error('Study boot error:', e);
    }
  }

  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
