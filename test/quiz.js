// ── Constants ──────────────────────────────────────────────
const ADMIN_PASSWORD = 'admin123';
const STORAGE_QUESTIONS = 'quiz_questions';
const STORAGE_RESULTS   = 'quiz_results';
const LETTERS = ['A', 'B', 'C', 'D'];

// ── State ───────────────────────────────────────────────────
let currentIndex = 0;
let score = 0;
let answered = false;
let participantName = '';
let activeQuestions = [];

// ── Helpers ─────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo(0, 0);
}

function getQuestions() {
  return JSON.parse(localStorage.getItem(STORAGE_QUESTIONS) || '[]');
}

function saveQuestions(qs) {
  localStorage.setItem(STORAGE_QUESTIONS, JSON.stringify(qs));
}

function getResults() {
  return JSON.parse(localStorage.getItem(STORAGE_RESULTS) || '[]');
}

function saveResults(rs) {
  localStorage.setItem(STORAGE_RESULTS, JSON.stringify(rs));
}

// ── Tab switching ────────────────────────────────────────────
function switchTab(tab) {
  document.getElementById('panel-single').classList.toggle('hidden', tab !== 'single');
  document.getElementById('panel-bulk').classList.toggle('hidden', tab !== 'bulk');
  document.getElementById('tab-single').classList.toggle('active', tab === 'single');
  document.getElementById('tab-bulk').classList.toggle('active', tab === 'bulk');
}

// ── Bulk JSON helpers ────────────────────────────────────────
function parseAndValidate(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new Error('Invalid JSON syntax. Please check your format.');
  }
  if (!Array.isArray(data)) throw new Error('JSON must be an array [ ... ]');
  if (data.length === 0)    throw new Error('Array is empty — no questions found.');

  data.forEach((q, i) => {
    const n = i + 1;
    if (!q.question || typeof q.question !== 'string')
      throw new Error(`Question ${n}: "question" field is missing or not a string.`);
    if (!Array.isArray(q.options) || q.options.length !== 4)
      throw new Error(`Question ${n}: "options" must be an array of exactly 4 items.`);
    if (q.options.some(o => !o || typeof o !== 'string'))
      throw new Error(`Question ${n}: all options must be non-empty strings.`);
    if (typeof q.answer !== 'number' || q.answer < 0 || q.answer > 3)
      throw new Error(`Question ${n}: "answer" must be a number between 0 and 3.`);
  });
  return data;
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById('bulk-json').value = e.target.result;
    showBulkMsg('success', `✅ File "${file.name}" loaded. Click Validate or Import.`);
  };
  reader.readAsText(file);
  event.target.value = '';
}

function validateJSON() {
  const raw = document.getElementById('bulk-json').value.trim();
  if (!raw) { showBulkMsg('error', 'Paste or upload a JSON file first.'); return; }
  try {
    const data = parseAndValidate(raw);
    showBulkMsg('success', `✅ Valid! ${data.length} question(s) ready to import.`);
  } catch (e) {
    showBulkMsg('error', '❌ ' + e.message);
  }
}

function importJSON() {
  const raw = document.getElementById('bulk-json').value.trim();
  if (!raw) { showBulkMsg('error', 'Paste or upload a JSON file first.'); return; }
  try {
    const data = parseAndValidate(raw);
    const qs = getQuestions();
    data.forEach(q => qs.push({ id: Date.now() + Math.random(), question: q.question.trim(), options: q.options.map(o => o.trim()), answer: q.answer }));
    saveQuestions(qs);
    document.getElementById('bulk-json').value = '';
    showBulkMsg('success', `✅ ${data.length} question(s) imported successfully!`);
    renderAdminQuestions();
  } catch (e) {
    showBulkMsg('error', '❌ ' + e.message);
  }
}

function showBulkMsg(type, msg) {
  const err = document.getElementById('bulk-error');
  const ok  = document.getElementById('bulk-success');
  err.classList.add('hidden'); ok.classList.add('hidden');
  if (type === 'error') { err.textContent = msg; err.classList.remove('hidden'); }
  else                  { ok.textContent  = msg; ok.classList.remove('hidden'); }
}

// ── Drag & drop on upload zone ───────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const zone = document.getElementById('upload-zone');
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.json')) {
      const reader = new FileReader();
      reader.onload = ev => {
        document.getElementById('bulk-json').value = ev.target.result;
        showBulkMsg('success', `✅ File "${file.name}" loaded. Click Validate or Import.`);
      };
      reader.readAsText(file);
    } else {
      showBulkMsg('error', 'Please drop a valid .json file.');
    }
  });
});


function adminLogin() {
  const pw = document.getElementById('admin-password').value;
  const err = document.getElementById('login-error');
  if (pw === ADMIN_PASSWORD) {
    err.classList.add('hidden');
    document.getElementById('admin-password').value = '';
    showScreen('admin-screen');
    renderAdminQuestions();
    renderAdminResults();
  } else {
    err.classList.remove('hidden');
  }
}

function adminLogout() {
  showScreen('landing-screen');
}

function addQuestion() {
  const text = document.getElementById('new-question').value.trim();
  const opts = [...document.querySelectorAll('.opt-input')].map(i => i.value.trim());
  const correct = parseInt(document.getElementById('correct-answer').value);
  const err = document.getElementById('add-error');

  if (!text || opts.some(o => !o)) {
    err.classList.remove('hidden');
    return;
  }
  err.classList.add('hidden');

  const qs = getQuestions();
  qs.push({ id: Date.now(), question: text, options: opts, answer: correct });
  saveQuestions(qs);

  // Reset form
  document.getElementById('new-question').value = '';
  document.querySelectorAll('.opt-input').forEach(i => i.value = '');
  document.getElementById('correct-answer').value = '0';

  renderAdminQuestions();
}

function deleteQuestion(id) {
  const qs = getQuestions().filter(q => q.id !== id);
  saveQuestions(qs);
  renderAdminQuestions();
}

function clearAllQuestions() {
  if (confirm('Delete ALL questions?')) {
    saveQuestions([]);
    renderAdminQuestions();
  }
}

function clearResults() {
  if (confirm('Clear all participant results?')) {
    saveResults([]);
    renderAdminResults();
  }
}

function renderAdminQuestions() {
  const qs = getQuestions();
  document.getElementById('q-count').textContent = qs.length;
  const list = document.getElementById('question-list');

  if (qs.length === 0) {
    list.innerHTML = '<p class="empty-msg">No questions added yet.</p>';
    return;
  }

  list.innerHTML = qs.map((q, i) => `
    <div class="q-item">
      <div class="q-item-header">
        <span class="q-item-text">${i + 1}. ${q.question}</span>
        <button class="delete-btn" onclick="deleteQuestion(${q.id})">×</button>
      </div>
      <div class="q-options">
        ${q.options.map((o, idx) =>
          `<span class="q-opt ${idx === q.answer ? 'correct-opt' : ''}">${LETTERS[idx]}: ${o}</span>`
        ).join('')}
      </div>
    </div>
  `).join('');
}

function renderAdminResults() {
  const rs = getResults();
  document.getElementById('r-count').textContent = rs.length;
  const list = document.getElementById('results-list');

  if (rs.length === 0) {
    list.innerHTML = '<p class="empty-msg">No results yet.</p>';
    return;
  }

  list.innerHTML = rs.slice().reverse().map(r => `
    <div class="r-item">
      <div>
        <div class="r-name">👤 ${r.name}</div>
        <div class="r-date">${r.date}</div>
      </div>
      <div class="r-score">${r.score}/${r.total} &nbsp;(${r.percent}%)</div>
    </div>
  `).join('');
}

// ── Quiz ─────────────────────────────────────────────────────
function startQuiz() {
  const nameInput = document.getElementById('participant-name').value.trim();
  const nameErr   = document.getElementById('name-error');

  if (!nameInput) {
    nameErr.classList.remove('hidden');
    return;
  }
  nameErr.classList.add('hidden');

  const qs = getQuestions();
  if (qs.length === 0) {
    showScreen('no-questions-screen');
    return;
  }

  participantName = nameInput;
  activeQuestions = qs;
  currentIndex = 0;
  score = 0;

  showScreen('quiz-screen');
  loadQuestion();
}

function loadQuestion() {
  answered = false;
  const q     = activeQuestions[currentIndex];
  const total = activeQuestions.length;

  document.getElementById('question-counter').textContent = `Question ${currentIndex + 1} of ${total}`;
  document.getElementById('score-tracker').textContent    = `Score: ${score}`;
  document.getElementById('question-number').textContent  = String(currentIndex + 1).padStart(2, '0');
  document.getElementById('question-text').textContent    = q.question;
  document.getElementById('progress-fill').style.width   = `${(currentIndex / total) * 100}%`;

  const nextBtn = document.getElementById('next-btn');
  nextBtn.disabled    = true;
  nextBtn.textContent = currentIndex === total - 1 ? 'See Results 🏁' : 'Next →';

  const container = document.getElementById('options-container');
  container.innerHTML = '';

  q.options.forEach((opt, i) => {
    const div = document.createElement('div');
    div.className = 'option';
    div.innerHTML = `<span class="option-letter">${LETTERS[i]}</span>${opt}`;
    div.addEventListener('click', () => selectAnswer(i, div));
    container.appendChild(div);
  });
}

function selectAnswer(selectedIndex, selectedEl) {
  if (answered) return;
  answered = true;

  const correct = activeQuestions[currentIndex].answer;
  document.querySelectorAll('.option').forEach((el, i) => {
    el.classList.add('disabled');
    if (i === correct) el.classList.add('correct');
  });

  if (selectedIndex === correct) {
    score++;
  } else {
    selectedEl.classList.add('wrong');
  }

  document.getElementById('score-tracker').textContent = `Score: ${score}`;
  document.getElementById('next-btn').disabled = false;
}

function nextQuestion() {
  currentIndex++;
  if (currentIndex < activeQuestions.length) {
    loadQuestion();
  } else {
    showResults();
  }
}

function showResults() {
  const total   = activeQuestions.length;
  const wrong   = total - score;
  const percent = Math.round((score / total) * 100);

  // Save result
  const rs = getResults();
  rs.push({
    name: participantName,
    score, total, percent,
    date: new Date().toLocaleString()
  });
  saveResults(rs);

  // Display
  document.getElementById('final-score').textContent    = score;
  document.getElementById('score-out-of').textContent   = `out of ${total}`;
  document.getElementById('correct-count').textContent  = score;
  document.getElementById('wrong-count').textContent    = wrong;
  document.getElementById('percent-score').textContent  = percent + '%';
  document.getElementById('participant-display').textContent = `👤 ${participantName}`;

  let emoji, title, message;
  if (percent === 100)     { emoji = '🏆'; title = 'Perfect Score!';   message = 'Outstanding! You got every question right!'; }
  else if (percent >= 80)  { emoji = '🎉'; title = 'Great Job!';       message = 'Excellent work! You really know your stuff.'; }
  else if (percent >= 60)  { emoji = '👍'; title = 'Good Effort!';     message = "Not bad! A little more practice and you'll ace it."; }
  else if (percent >= 40)  { emoji = '📚'; title = 'Keep Studying!';   message = "You're getting there. Review and try again."; }
  else                     { emoji = '💪'; title = "Don't Give Up!";   message = 'Everyone starts somewhere. Keep practicing!'; }

  document.getElementById('result-emoji').textContent   = emoji;
  document.getElementById('result-title').textContent   = title;
  document.getElementById('result-message').textContent = message;
  document.getElementById('progress-fill').style.width  = '100%';

  showScreen('result-screen');
}

// ── Enter key support ────────────────────────────────────────
document.getElementById('admin-password').addEventListener('keydown', e => {
  if (e.key === 'Enter') adminLogin();
});
document.getElementById('participant-name').addEventListener('keydown', e => {
  if (e.key === 'Enter') startQuiz();
});
