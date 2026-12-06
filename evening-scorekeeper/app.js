const STORAGE_KEY = 'manillen-evening-v1';
const WIN_THRESHOLD = 120;

const defaultState = () => ({
  phase: 'setup',
  lang: 'nl',
  teamA: 'Wulder',
  teamB: 'Zulder',
  rounds: []
});

let state = load();
let draftA = '';
let draftB = '';
let editingIndex = null;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    return defaultState();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function totals() {
  return state.rounds.reduce((t, r) => ({ a: t.a + r.a, b: t.b + r.b }), { a: 0, b: 0 });
}

function t(key, vars) {
  let s = (I18N[state.lang] && I18N[state.lang][key]) || I18N.nl[key] || key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replaceAll('{' + k + '}', v);
    }
  }
  return s;
}

function teamName(side) {
  const name = side === 'a' ? state.teamA : state.teamB;
  return name.trim() || (side === 'a' ? 'Wulder' : 'Zulder');
}

function winner() {
  const { a, b } = totals();
  if (a > WIN_THRESHOLD) return 'a';
  if (b > WIN_THRESHOLD) return 'b';
  return null;
}

function checkWin() {
  if (winner()) state.phase = 'final';
}

function applyStaticText() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === state.lang);
  });
}

function showView(name) {
  ['setup', 'scoring', 'final'].forEach(v => {
    document.getElementById('view-' + v).hidden = v !== name;
  });
}

function renderSetup() {
  const a = document.getElementById('input-teamA');
  const b = document.getElementById('input-teamB');
  if (document.activeElement !== a) a.value = state.teamA;
  if (document.activeElement !== b) b.value = state.teamB;
}

function renderScoring() {
  const { a, b } = totals();
  document.getElementById('score-a').textContent = a;
  document.getElementById('score-b').textContent = b;
  document.getElementById('team-name-a').textContent = teamName('a');
  document.getElementById('team-name-b').textContent = teamName('b');
  document.getElementById('chip-round').textContent = t('round') + ' ' + (state.rounds.length + 1);
  document.getElementById('label-a').textContent = t('pointsFor', { team: teamName('a') });
  document.getElementById('label-b').textContent = t('pointsFor', { team: teamName('b') });

  const inputA = document.getElementById('input-a');
  const inputB = document.getElementById('input-b');
  if (document.activeElement !== inputA) inputA.value = draftA;
  if (document.activeElement !== inputB) inputB.value = draftB;

  const btnAdd = document.getElementById('btn-add');
  btnAdd.textContent = editingIndex === null
    ? t('addRound')
    : t('saveRound', { n: editingIndex + 1 });
  document.getElementById('btn-cancel-edit').hidden = editingIndex === null;
  document.getElementById('btn-undo').disabled = state.rounds.length === 0;
  updateHint();

  const list = document.getElementById('history-list');
  document.getElementById('no-rounds').hidden = state.rounds.length > 0;
  list.innerHTML = state.rounds.map((r, i) => `
    <li class="history-item">
      <span class="history-round">${t('round')} ${i + 1}</span>
      <span class="history-score">${r.a} – ${r.b}</span>
      <span class="history-actions">
        <button class="mini-btn" data-edit="${i}">${t('edit')}</button>
        <button class="mini-btn danger" data-delete="${i}">${t('delete')}</button>
      </span>
    </li>
  `).join('');
}

function renderFinal() {
  const { a, b } = totals();
  const w = winner();
  document.getElementById('winner-title').textContent = t('wins', { team: teamName(w) });
  document.getElementById('final-line').textContent = t('finalLine', {
    a, b, n: state.rounds.length
  });
  document.getElementById('final-list').innerHTML = state.rounds.map((r, i) => `
    <li class="history-item">
      <span class="history-round">${t('round')} ${i + 1}</span>
      <span class="history-score">${r.a} – ${r.b}</span>
    </li>
  `).join('');
}

function updateHint() {
  const hint = document.getElementById('hint');
  const a = parseInt(draftA, 10);
  const b = parseInt(draftB, 10);
  if (draftA === '' || draftB === '' || isNaN(a) || isNaN(b)) {
    hint.hidden = true;
    return;
  }
  hint.hidden = a + b === 120;
  hint.textContent = t('sumHint', { sum: a + b });
}

function render() {
  applyStaticText();
  checkWin();
  if (state.phase === 'final') {
    showView('final');
    renderFinal();
  } else if (state.phase === 'scoring') {
    showView('scoring');
    renderScoring();
  } else {
    showView('setup');
    renderSetup();
  }
}

function parsePoints(value) {
  if (value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) return null;
  return n;
}

function bind() {
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      save();
      render();
    });
  });

  const inputA = document.getElementById('input-teamA');
  const inputB = document.getElementById('input-teamB');
  inputA.addEventListener('input', () => { state.teamA = inputA.value; save(); });
  inputB.addEventListener('input', () => { state.teamB = inputB.value; save(); });

  document.getElementById('btn-start').addEventListener('click', () => {
    state.phase = 'scoring';
    save();
    render();
  });

  const scoreA = document.getElementById('input-a');
  const scoreB = document.getElementById('input-b');
  scoreA.addEventListener('input', () => { draftA = scoreA.value; updateHint(); });
  scoreB.addEventListener('input', () => { draftB = scoreB.value; updateHint(); });

  document.getElementById('btn-add').addEventListener('click', () => {
    const a = parsePoints(draftA);
    const b = parsePoints(draftB);
    if (a === null || b === null) {
      const hint = document.getElementById('hint');
      hint.hidden = false;
      hint.textContent = t('invalidPoints');
      return;
    }
    if (editingIndex === null) {
      state.rounds.push({ a, b });
    } else {
      state.rounds[editingIndex] = { a, b };
      editingIndex = null;
    }
    draftA = '';
    draftB = '';
    save();
    render();
  });

  document.getElementById('btn-cancel-edit').addEventListener('click', () => {
    editingIndex = null;
    draftA = '';
    draftB = '';
    render();
  });

  document.getElementById('btn-undo').addEventListener('click', () => {
    if (state.rounds.length === 0) return;
    state.rounds.pop();
    if (editingIndex === state.rounds.length) editingIndex = null;
    save();
    render();
  });

  document.getElementById('history-list').addEventListener('click', ev => {
    const editBtn = ev.target.closest('[data-edit]');
    const deleteBtn = ev.target.closest('[data-delete]');
    if (editBtn) {
      editingIndex = Number(editBtn.dataset.edit);
      const r = state.rounds[editingIndex];
      draftA = String(r.a);
      draftB = String(r.b);
      render();
      document.getElementById('input-a').focus();
    } else if (deleteBtn) {
      const i = Number(deleteBtn.dataset.delete);
      state.rounds.splice(i, 1);
      if (editingIndex === i) {
        editingIndex = null;
        draftA = '';
        draftB = '';
      } else if (editingIndex !== null && editingIndex > i) {
        editingIndex--;
      }
      save();
      render();
    }
  });

  document.getElementById('btn-new').addEventListener('click', () => {
    state.phase = 'setup';
    state.rounds = [];
    editingIndex = null;
    draftA = '';
    draftB = '';
    save();
    render();
  });
}

bind();
render();
