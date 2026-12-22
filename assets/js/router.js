(function () {
  const nameInput = document.getElementById('student-name-input');
  const gradeSelect = document.getElementById('grade-select');
  const courseSelect = document.getElementById('course-select');
  const chapterSelect = document.getElementById('chapter-select');
  const lessonList = document.getElementById('lesson-list');
  const practiceBtn = document.getElementById('start-practice-btn');
  const quizBtn = document.getElementById('start-quiz-btn');
  const gameBtn = document.getElementById('launch-game-btn');
  const quizContainer = document.getElementById('quiz-container');
  const formError = document.getElementById('form-error');

  let curriculum = null;
  const isFileProtocol = window.location.protocol === 'file:';

  try {
    const savedName = localStorage.getItem('mathPlatformStudentName') || '';
    if (savedName && nameInput) nameInput.value = savedName;
  } catch (_) {}

  async function loadJson(relPath, embeddedFallback) {
    if (!isFileProtocol) {
      try {
        const res = await fetch(relPath);
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    if (embeddedFallback) return embeddedFallback;
    throw new Error(`Unable to load ${relPath}`);
  }

  async function init() {
    try {
      curriculum = await loadJson('data/curriculum-index.json', (window.EMBEDDED_CURRICULUM || (window.MATH_PLATFORM_DATA && window.MATH_PLATFORM_DATA.curriculum)));
      populateGrades();
    } catch (err) {
      lessonList.innerHTML = `<span style="color:#dc2626;">Error loading curriculum: ${err.message}</span>`;
    }
  }

  function populateGrades() {
    gradeSelect.innerHTML = '';
    curriculum.grades.forEach((g, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = g.label;
      gradeSelect.appendChild(opt);
    });
    populateCourses();
  }

  function populateCourses() {
    const grade = curriculum.grades[gradeSelect.value];
    courseSelect.innerHTML = '';
    grade.courses.forEach((c, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = c.title;
      courseSelect.appendChild(opt);
    });
    populateChapters();
  }

  function populateChapters() {
    const grade = curriculum.grades[gradeSelect.value];
    const course = grade.courses[courseSelect.value];
    chapterSelect.innerHTML = '';
    course.chapters.forEach((ch, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = `Ch. ${ch.number}: ${ch.title}`;
      chapterSelect.appendChild(opt);
    });
    renderLessons();
  }

  function getSelection() {
    const grade = curriculum.grades[gradeSelect.value];
    const course = grade.courses[courseSelect.value];
    const chapter = course.chapters[chapterSelect.value];
    return { grade, course, chapter };
  }

  function renderLessons() {
    const { chapter } = getSelection();
    if (!chapter || !chapter.lessons) {
      lessonList.innerHTML = '';
      return;
    }
    const items = chapter.lessons
      .map(l => `<li><strong>${l.code}</strong> ${l.title} ${l.page ? `<span style="color:#64748b;">(p. ${l.page})</span>` : ''}</li>`)
      .join('');
    lessonList.innerHTML = `<strong>Lessons in this chapter:</strong><ul style="margin:6px 0 0; padding-left:20px;">${items}</ul>`;
  }

  function requireStudentName() {
    const name = (nameInput.value || '').trim();
    if (!name) {
      formError.textContent = 'Please write your name before starting practice or the quiz.';
      nameInput.focus();
      return null;
    }
    formError.textContent = '';
    try { localStorage.setItem('mathPlatformStudentName', name); } catch (_) {}
    return name;
  }

  async function launchSession(mode) {
    const studentName = requireStudentName();
    if (!studentName) return;

    const { chapter } = getSelection();
    try {
      const fallback = (window.EMBEDDED_QUESTION_BANKS && window.EMBEDDED_QUESTION_BANKS[chapter.dataFile]) || (window.MATH_PLATFORM_DATA && window.MATH_PLATFORM_DATA.questions && window.MATH_PLATFORM_DATA.questions[chapter.dataFile]);
      const bank = await loadJson(chapter.dataFile, fallback);
      quizContainer.classList.remove('hidden');
      window.QuizEngine.start(quizContainer, bank, {
        mode,
        limit: 20,
        studentName,
        onTakeQuiz: () => launchSession('quiz')
      });
      quizContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      quizContainer.classList.remove('hidden');
      quizContainer.innerHTML = `<p style="color:#dc2626;">Could not load question bank: ${err.message}</p>`;
    }
  }

  function openGame() {
    const { grade, course, chapter } = getSelection();
    const params = new URLSearchParams({
      grade: grade.grade,
      course: course.id,
      chapter: chapter.id
    });
    window.location.href = `games/chutes-and-ladders.html?${params.toString()}`;
  }

  gradeSelect.addEventListener('change', populateCourses);
  courseSelect.addEventListener('change', populateChapters);
  chapterSelect.addEventListener('change', renderLessons);
  practiceBtn.addEventListener('click', () => launchSession('practice'));
  quizBtn.addEventListener('click', () => launchSession('quiz'));
  gameBtn.addEventListener('click', openGame);

  document.addEventListener('DOMContentLoaded', init);
})();
