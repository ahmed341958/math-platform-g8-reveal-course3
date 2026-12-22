window.GameAdapter = (function () {
  let queue = [];
  let cursor = 0;

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function loadFromUrl(indexPath = '../data/curriculum-index.json') {
    const params = new URLSearchParams(window.location.search);
    const gradeParam = Number(params.get('grade'));
    const courseId = params.get('course');
    const chapterId = params.get('chapter');

    let curriculum = null;
    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch(indexPath);
        if (res.ok) curriculum = await res.json();
      } catch (_) {}
    }
    if (!curriculum) curriculum = window.EMBEDDED_CURRICULUM;
    if (!curriculum) throw new Error('Curriculum data not available.');

    const gradeObj = curriculum.grades.find(g => g.grade === gradeParam) || curriculum.grades[0];
    const courseObj = gradeObj.courses.find(c => c.id === courseId) || gradeObj.courses[0];
    const chapterObj = courseObj.chapters.find(ch => ch.id === chapterId) || courseObj.chapters[0];

    let bank = null;
    if (window.location.protocol !== 'file:') {
      try {
        const bankRes = await fetch(`../${chapterObj.dataFile}`);
        if (bankRes.ok) bank = await bankRes.json();
      } catch (_) {}
    }
    if (!bank && window.EMBEDDED_QUESTION_BANKS) {
      bank = window.EMBEDDED_QUESTION_BANKS[chapterObj.dataFile];
    }
    if (!bank) throw new Error(`Question bank not available for ${chapterObj.dataFile}`);

    queue = shuffle(bank.questions || []);
    cursor = 0;
    return {
      grade: gradeObj.label,
      course: courseObj.title,
      chapter: chapterObj.title,
      count: queue.length
    };
  }

  function nextQuestion() {
    if (queue.length === 0) return null;
    if (cursor >= queue.length) {
      queue = shuffle(queue);
      cursor = 0;
    }
    return queue[cursor++];
  }

  return { loadFromUrl, nextQuestion };
})();
