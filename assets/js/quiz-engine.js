window.QuizEngine = (function () {
  let container = null;
  let bank = null;
  let questions = [];
  let index = 0;
  let score = 0;
  let answered = false;
  let opts = { mode: 'quiz', limit: 20, studentName: 'Student', onTakeQuiz: null };

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getChapterVideos(chapterBank) {
    const map = window.CHAPTER_VIDEOS || {};
    if (!chapterBank) return [];

    // 1. Direct dataFile match
    if (chapterBank.dataFile && map[chapterBank.dataFile]) {
      return map[chapterBank.dataFile];
    }

    // 2. Match by chapterId (e.g. g8-alg1-ch05, ch05-linear-inequalities, etc.)
    const cid = String(chapterBank.chapterId || chapterBank.id || '').toLowerCase();
    const grade = chapterBank.grade ? `g${chapterBank.grade}` : '';
    const course = String(chapterBank.course || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    if (cid) {
      for (const [k, list] of Object.entries(map)) {
        const kl = k.toLowerCase();
        if (kl.includes(cid)) return list;
      }
    }

    // 3. Match by grade + course + chapter number (ch01..ch12)
    const chMatch = cid.match(/ch\d+/);
    if (grade && chMatch) {
      for (const [k, list] of Object.entries(map)) {
        const kl = k.toLowerCase();
        if (kl.includes(grade) && kl.includes(chMatch[0])) {
          if (!course || kl.includes(course.slice(0, 4))) return list;
        }
      }
      for (const [k, list] of Object.entries(map)) {
        const kl = k.toLowerCase();
        if (kl.includes(grade) && kl.includes(chMatch[0])) return list;
      }
    }

    // 4. Match by title keywords
    const titleWords = String(chapterBank.title || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 5);
    for (const [k, list] of Object.entries(map)) {
      const kl = k.toLowerCase();
      if (titleWords.some(w => kl.includes(w))) return list;
    }

    return [];
  }

  function renderVideoPanelHtml(chapterBank) {
    const vids = getChapterVideos(chapterBank);
    if (!vids.length) return '';
    return `
      <div class="video-help-box" style="margin-top:12px; padding:12px 14px; border:1.5px solid #bfdbfe; background:#eff6ff; border-radius:10px;">
        <div style="font-size:0.88rem; font-weight:700; color:#1e40af; margin-bottom:8px;">&#9654; Watch a YouTube Explanation for This Chapter:</div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          ${vids.map(v => `<a href="${v.url}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:6px; padding:7px 12px; background:#dc2626; color:#fff; border-radius:8px; font-size:0.84rem; font-weight:600; text-decoration:none; box-shadow:0 1px 2px rgba(0,0,0,0.12);">&#9654; ${v.title}</a>`).join('')}
        </div>
      </div>`;
  }

  function renderMath(el) {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
  }

  function start(targetEl, chapterBank, userOpts = {}) {
    container = targetEl;
    bank = chapterBank;
    opts = {
      mode: userOpts.mode || 'quiz',
      limit: userOpts.limit || 20,
      studentName: userOpts.studentName || 'Student',
      onTakeQuiz: userOpts.onTakeQuiz || null
    };

    const pool = bank.questions || [];
    if (pool.length === 0) {
      container.innerHTML = `<p>No questions found in <strong>${bank.title}</strong> yet.</p>`;
      return;
    }

    const count = Math.min(opts.limit, pool.length);
    questions = opts.mode === 'practice' ? shuffle(pool).slice(0, count) : pool.slice(0, count);
    index = 0;
    score = 0;
    answered = false;
    renderQuestion();
  }

  function renderQuestion() {
    answered = false;
    const q = questions[index];
    const total = questions.length;
    const isPractice = opts.mode === 'practice';
    const chapterVideos = getChapterVideos(bank);

    const choicesHtml = q.choices
      .map((c, i) => `<button class="choice" data-idx="${i}"><strong>${String.fromCharCode(65 + i)}.</strong> ${c}</button>`)
      .join('');

    container.innerHTML = `
      <div class="row" style="justify-content:space-between; margin-bottom:10px;">
        <div class="row" style="gap:8px;">
          <span class="badge ${isPractice ? 'practice' : 'quiz'}">${isPractice ? 'Practice Mode (20)' : 'Quiz Mode (20)'}</span>
          <span style="font-size:14px; color:#334155;"><strong>${opts.studentName}</strong></span>
        </div>
        <span style="font-size:14px; color:#475569;">Question ${index + 1} of ${total} · Score: ${score}</span>
      </div>
      <h2 style="margin:8px 0 12px; font-size:19px;">${q.prompt}</h2>
      <div id="choices-wrap">${choicesHtml}</div>
      <div class="row" style="margin-top:12px; flex-wrap:wrap; gap:8px;">
        ${isPractice && q.hint ? `<button id="hint-btn">Show Hint</button>` : ''}
        ${isPractice && chapterVideos.length ? `<button id="video-btn" type="button" style="background:#dc2626; color:#fff; border:none; border-radius:8px; padding:8px 14px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">&#9654; Watch Video Help (${chapterVideos.length})</button>` : ''}
        <button id="next-btn" class="primary hidden">${index + 1 < total ? 'Next Question →' : (isPractice ? 'Finish Practice' : 'Finish Quiz')}</button>
      </div>
      <div id="hint-slot"></div>
      <div id="video-slot" class="hidden"></div>
      <div id="feedback-slot"></div>
    `;

    renderMath(container);

    container.querySelectorAll('.choice').forEach(btn => {
      btn.addEventListener('click', () => handleChoice(Number(btn.dataset.idx)));
    });

    const hintBtn = container.querySelector('#hint-btn');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        const slot = container.querySelector('#hint-slot');
        slot.innerHTML = `<div class="hint-box"><strong>Hint:</strong> ${q.hint}</div>`;
        renderMath(slot);
        hintBtn.disabled = true;
      });
    }

    const videoBtn = container.querySelector('#video-btn');
    if (videoBtn) {
      videoBtn.addEventListener('click', () => {
        const vSlot = container.querySelector('#video-slot');
        const isHidden = vSlot.classList.contains('hidden');
        if (isHidden) {
          vSlot.innerHTML = renderVideoPanelHtml(bank);
          vSlot.classList.remove('hidden');
          videoBtn.innerHTML = `&#10005; Hide Video Help`;
        } else {
          vSlot.classList.add('hidden');
          videoBtn.innerHTML = `&#9654; Watch Video Help (${chapterVideos.length})`;
        }
      });
    }

    container.querySelector('#next-btn').addEventListener('click', () => {
      index++;
      if (index < total) renderQuestion();
      else renderSummary();
    });
  }

  function handleChoice(selectedIdx) {
    if (answered) return;
    answered = true;

    const q = questions[index];
    const isCorrect = selectedIdx === q.correctIndex;
    if (isCorrect) score++;

    container.querySelectorAll('.choice').forEach(btn => {
      const idx = Number(btn.dataset.idx);
      btn.disabled = true;
      if (idx === q.correctIndex) btn.classList.add('correct');
      else if (idx === selectedIdx && !isCorrect) btn.classList.add('wrong');
    });

    const stepsHtml = (q.solutionSteps || []).map(s => `<li>${s}</li>`).join('');
    const feedbackSlot = container.querySelector('#feedback-slot');
    if (opts.mode === 'practice') {
      feedbackSlot.innerHTML = `
        <div class="solution-box">
          <strong style="color:${isCorrect ? '#15803d' : '#b91c1c'};">
            ${isCorrect ? 'Correct!' : 'Not quite — review the steps below:'}
          </strong>
          <ol style="margin:8px 0 0; padding-left:20px;">${stepsHtml}</ol>
          ${renderVideoPanelHtml(bank)}
        </div>
      `;
    } else {
      feedbackSlot.innerHTML = `
        <div class="solution-box">
          <strong style="color:${isCorrect ? '#15803d' : '#b91c1c'};">
            ${isCorrect ? 'Recorded: Correct' : 'Recorded: Incorrect'}
          </strong>
        </div>
      `;
    }

    renderMath(feedbackSlot);
    container.querySelector('#next-btn').classList.remove('hidden');
  }

  function renderSummary() {
    const total = questions.length;
    const pct = Math.round((score / total) * 100);
    const isPractice = opts.mode === 'practice';

    try {
      const prev = JSON.parse(localStorage.getItem('mathPlatformScores') || '[]');
      prev.push({
        studentName: opts.studentName,
        mode: opts.mode,
        chapterId: bank.chapterId,
        chapterTitle: `Grade ${bank.grade} ${bank.course} — ${bank.title}`,
        score,
        total,
        pct,
        timestamp: Date.now()
      });
      localStorage.setItem('mathPlatformScores', JSON.stringify(prev.slice(-200)));
    } catch (_) {}

    container.innerHTML = `
      <h2 style="margin-top:0;">${isPractice ? 'Practice Complete (20 Questions)' : 'Quiz Complete (20 Questions)'}</h2>
      <p style="font-size:17px;">Student: <strong>${opts.studentName}</strong></p>
      <p style="font-size:18px;">Score: <strong>${score} / ${total}</strong> (${pct}%).</p>
      <div class="row">
        <button id="retry-btn" class="primary">${isPractice ? 'Practice Another 20' : 'Retake Quiz'}</button>
        ${isPractice && opts.onTakeQuiz ? '<button id="go-quiz-btn" class="secondary">Now Take 20-Question Quiz →</button>' : ''}
      </div>
    `;
    container.querySelector('#retry-btn').addEventListener('click', () => start(container, bank, opts));
    const goQuizBtn = container.querySelector('#go-quiz-btn');
    if (goQuizBtn) goQuizBtn.addEventListener('click', () => opts.onTakeQuiz());
  }

  return { start };
})();
