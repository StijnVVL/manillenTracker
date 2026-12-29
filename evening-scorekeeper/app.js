const STORAGE_KEY = 'manillen-evening-v1';
const WIN_THRESHOLD = 120;
const HEARTS_LOSE = 100;
const MULT_STEPS = [1, 2, 4];
const VIEWS = ['home', 'versions', 'soon', 'setup', 'dealer', 'scoring', 'final'];

const defaultState = (lang = 'nl') => ({
  phase: 'home',
  lang,
  game: null,
  version: null,
  teamA: 'Wulder',
  teamB: 'Zulder',
  players: [1, 2, 3, 4].map(n => I18N[lang].player.replace('{n}', n)),
  firstDealer: 0,
  rounds: [],
  heartsRounds: []
});

let state = load();
let draftPoints = '';
let draftWinner = 'a';
let draftMult = MULT_STEPS[0];
let editingIndex = null;
let draftHearts = ['', '', '', ''];
let editingHearts = null;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const s = { ...defaultState(), ...JSON.parse(raw) };
    if (!Array.isArray(s.players) || s.players.length !== 4) s.players = defaultState(s.lang).players;
    if (!Array.isArray(s.rounds)) s.rounds = [];
    s.rounds = s.rounds.map((r, i) => {
      const flatPrev = i > 0 && s.rounds[i - 1] && s.rounds[i - 1].a === 0 && s.rounds[i - 1].b === 0;
      const allowed = flatPrev ? [2, 4] : MULT_STEPS;
      return { a: r.a || 0, b: r.b || 0, mult: allowed.includes(r.mult) ? r.mult : allowed[0] };
    });
    if (!Array.isArray(s.heartsRounds)) s.heartsRounds = [];
    s.heartsRounds = s.heartsRounds.map(r => ({
      points: [0, 1, 2, 3].map(i => (Array.isArray(r.points) && Number.isInteger(r.points[i]) && r.points[i] >= 0 ? r.points[i] : 0)),
      dealer: Number.isInteger(r.dealer) ? r.dealer % 4 : 0
    }));
    if (!Number.isInteger(s.firstDealer) || s.firstDealer < 0 || s.firstDealer > 3) s.firstDealer = 0;
    if (!VIEWS.includes(s.phase)) s.phase = 'home';
    return s;
  } catch {
    return defaultState();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function isHearts() {
  return state.game === 'hartenjagen';
}

function totals() {
  return state.rounds.reduce(
    (t, r) => ({ a: t.a + r.a * r.mult, b: t.b + r.b * r.mult }),
    { a: 0, b: 0 }
  );
}

function heartsTotals() {
  const t = [0, 0, 0, 0];
  state.heartsRounds.forEach(r => r.points.forEach((p, i) => { t[i] += p; }));
  return t;
}

function roundCount() {
  return isHearts() ? state.heartsRounds.length : state.rounds.length;
}

function dealerIndex() {
  return (state.firstDealer + roundCount()) % state.players.length;
}

function roundDealer(i) {
  return (state.firstDealer + i) % state.players.length;
}

function isFlat(r) {
  return r.a === 0 && r.b === 0;
}

function multSteps() {
  const flatPrev = editingIndex !== null
    ? editingIndex > 0 && isFlat(state.rounds[editingIndex - 1])
    : state.rounds.length > 0 && isFlat(state.rounds[state.rounds.length - 1]);
  return flatPrev ? [2, 4] : MULT_STEPS;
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

function gameKey(game) {
  if (game === 'suites-trixes') return 'suites';
  return game;
}

function teamName(side) {
  const name = side === 'a' ? state.teamA : state.teamB;
  return name.trim() || (side === 'a' ? 'Wulder' : 'Zulder');
}

function playerName(i) {
  const name = state.players[i] && state.players[i].trim();
  return name || I18N[state.lang].player.replace('{n}', i + 1);
}

function winner() {
  const { a, b } = totals();
  if (a > WIN_THRESHOLD) return 'a';
  if (b > WIN_THRESHOLD) return 'b';
  return null;
}

function heartsOver() {
  return heartsTotals().some(p => p >= HEARTS_LOSE);
}

function heartsWinnerIndex() {
  const t = heartsTotals();
  let min = 0;
  t.forEach((p, i) => { if (p < t[min]) min = i; });
  return min;
}

function checkWin() {
  if (isHearts()) {
    if (heartsOver()) state.phase = 'final';
  } else if (winner()) {
    state.phase = 'final';
  }
}

function applyStaticText() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === state.lang);
  });
  const back = document.getElementById('btn-back');
  back.hidden = state.phase === 'home';
  back.setAttribute('aria-label', t('back'));
  const pill = document.getElementById('game-pill');
  if (state.game && state.phase !== 'home') {
    pill.hidden = false;
    pill.textContent = t(gameKey(state.game));
  } else {
    pill.hidden = true;
  }
}

function showView(name) {
  VIEWS.forEach(v => {
    document.getElementById('view-' + v).hidden = v !== name;
  });
}

const PLAYER_INPUT_IDS = ['input-a1', 'input-b1', 'input-a2', 'input-b2'];
const HEARTS_INPUT_IDS = ['input-h1', 'input-h2', 'input-h3', 'input-h4'];

function renderSetup() {
  const hearts = isHearts();
  document.getElementById('setup-manillen').hidden = hearts;
  document.getElementById('setup-hearts').hidden = !hearts;
  if (hearts) {
    HEARTS_INPUT_IDS.forEach((id, i) => {
      const input = document.getElementById(id);
      document.getElementById('label-' + id.slice(6)).textContent = t('player', { n: i + 1 });
      if (document.activeElement !== input) input.value = state.players[i];
    });
    return;
  }
  const teamA = document.getElementById('input-teamA');
  const teamB = document.getElementById('input-teamB');
  if (document.activeElement !== teamA) teamA.value = state.teamA;
  if (document.activeElement !== teamB) teamB.value = state.teamB;
  PLAYER_INPUT_IDS.forEach((id, i) => {
    const input = document.getElementById(id);
    const label = document.getElementById('label-' + id.slice(6));
    label.textContent = t('player', { n: Math.floor(i / 2) + 1 });
    if (document.activeElement !== input) input.value = state.players[i];
  });
  document.getElementById('teams-hint').textContent = t('teamsHint', {
    teamA: teamName('a'),
    teamB: teamName('b')
  });
}

function renderDealerPick() {
  document.getElementById('dealer-pick').innerHTML = state.players.map((_, i) =>
    `<button class="btn btn-secondary btn-block" data-dealer="${i}">${playerName(i)}</button>`
  ).join('');
}

function renderVersions() {
  const selected = state.version || '4';
  document.querySelectorAll('#view-versions [data-version]').forEach(card => {
    card.classList.toggle('selected', card.dataset.version === selected);
  });
}

function renderScoring() {
  document.getElementById('scoring-manillen').hidden = isHearts();
  document.getElementById('scoring-hearts').hidden = !isHearts();
  if (isHearts()) renderScoringHearts();
  else renderScoringManillen();
}

function renderScoringManillen() {
  const { a, b } = totals();
  document.getElementById('score-a').textContent = a;
  document.getElementById('score-b').textContent = b;
  document.getElementById('team-name-a').textContent = teamName('a');
  document.getElementById('team-name-b').textContent = teamName('b');
  document.getElementById('chip-round').textContent = t('round') + ' ' + (state.rounds.length + 1);

  const dealer = dealerIndex();
  document.getElementById('dealer-line').innerHTML = state.players.map((_, i) =>
    `<span class="dealer-item${i === dealer ? ' dealer' : ''}">${i === dealer ? '●' : '○'} ${playerName(i)}</span>`
  ).join('');

  const inputPoints = document.getElementById('input-points');
  if (document.activeElement !== inputPoints) inputPoints.value = draftPoints;
  document.getElementById('btn-win-a').textContent = teamName('a');
  document.getElementById('btn-win-b').textContent = teamName('b');
  document.getElementById('btn-win-a').classList.toggle('selected', draftWinner === 'a');
  document.getElementById('btn-win-b').classList.toggle('selected', draftWinner === 'b');
  document.getElementById('btn-win-flat').classList.toggle('selected', draftWinner === 'flat');

  const btnAdd = document.getElementById('btn-add');
  btnAdd.textContent = editingIndex === null
    ? t('addRound')
    : t('saveRound', { n: editingIndex + 1 });
  const steps = multSteps();
  if (!steps.includes(draftMult)) draftMult = steps[0];
  document.getElementById('btn-mult').textContent = draftMult === 1
    ? t('noDouble')
    : t('mult') + ' ×' + draftMult;

  const hint = document.getElementById('hint');
  const forcedDouble = editingIndex === null && state.rounds.length > 0 && isFlat(state.rounds[state.rounds.length - 1]);
  hint.hidden = !forcedDouble;
  if (forcedDouble) hint.textContent = t('flatNext');

  document.getElementById('no-rounds').hidden = state.rounds.length > 0;
  document.getElementById('history-list').innerHTML = state.rounds.map((r, i) => {
    const winA = r.a > r.b;
    const winB = r.b > r.a;
    return `
    <li class="history-item">
      <details class="round-details">
        <summary class="round-summary">
          <span class="history-round">${t('round')} ${i + 1}${isFlat(r) ? ` <span class="chip chip-flat">${t('flat')}</span>` : ''}</span>
          <span class="history-dealer">● ${playerName(roundDealer(i))}</span>
          <span class="history-score"><span class="${winA ? 'win-a' : ''}">${r.a}</span> – <span class="${winB ? 'win-b' : ''}">${r.b}</span>${r.mult > 1 ? ' ×' + r.mult : ''}</span>
          ${winA || winB ? `<span class="chip ${winA ? 'chip-a' : 'chip-b'}">${teamName(winA ? 'a' : 'b')}</span>` : ''}
        </summary>
        <div class="round-actions">
          <button class="mini-btn" data-edit="${i}">${t('edit')}</button>
          <button class="mini-btn danger" data-delete="${i}">${t('delete')}</button>
          ${i === state.rounds.length - 1 ? `<button class="mini-btn danger" data-undo-last>${t('undoLast')}</button>` : ''}
        </div>
      </details>
    </li>
  `;
  }).join('');
}

const HEARTS_POINT_INPUT_IDS = ['input-hp1', 'input-hp2', 'input-hp3', 'input-hp4'];

function renderScoringHearts() {
  const totalsH = heartsTotals();
  document.getElementById('score-grid-h').innerHTML = state.players.map((_, i) =>
    `<div class="score-cell"><div class="score score-h${i % 2}">${totalsH[i]}</div><div class="team-name">${playerName(i)}</div></div>`
  ).join('');
  document.getElementById('chip-round-h').textContent = t('round') + ' ' + (state.heartsRounds.length + 1);

  const dealer = dealerIndex();
  document.getElementById('dealer-line-h').innerHTML = state.players.map((_, i) =>
    `<span class="dealer-item${i === dealer ? ' dealer' : ''}">${i === dealer ? '●' : '○'} ${playerName(i)}</span>`
  ).join('');

  HEARTS_POINT_INPUT_IDS.forEach((id, i) => {
    document.getElementById('label-' + id.slice(6)).textContent = playerName(i);
    const input = document.getElementById(id);
    if (document.activeElement !== input) input.value = draftHearts[i];
  });

  document.getElementById('btn-add-h').textContent = editingHearts === null
    ? t('addRound')
    : t('saveRound', { n: editingHearts + 1 });

  document.getElementById('no-rounds-h').hidden = state.heartsRounds.length > 0;
  document.getElementById('history-list-h').innerHTML = state.heartsRounds.map((r, i) => `
    <li class="history-item">
      <details class="round-details">
        <summary class="round-summary">
          <span class="history-round">${t('round')} ${i + 1}</span>
          <span class="history-dealer">● ${playerName(r.dealer)}</span>
          <span class="history-score">${r.points.join(' – ')}</span>
        </summary>
        <div class="round-actions">
          <button class="mini-btn" data-edit-h="${i}">${t('edit')}</button>
          <button class="mini-btn danger" data-delete-h="${i}">${t('delete')}</button>
          ${i === state.heartsRounds.length - 1 ? `<button class="mini-btn danger" data-undo-h>${t('undoLast')}</button>` : ''}
        </div>
      </details>
    </li>
  `).join('');
}

function renderFinal() {
  if (isHearts()) {
    const min = heartsWinnerIndex();
    const totalsH = heartsTotals();
    document.getElementById('winner-title').textContent = t('wins', { team: playerName(min) });
    document.getElementById('final-line').textContent = t('heartsFinal', {
      player: playerName(min), min: totalsH[min], n: state.heartsRounds.length
    });
    document.getElementById('final-list').innerHTML = state.heartsRounds.map((r, i) => `
      <li class="history-item">
        <span class="history-round">${t('round')} ${i + 1}</span>
        <span class="history-dealer">● ${playerName(r.dealer)}</span>
        <span class="history-score">${r.points.join(' – ')}</span>
      </li>
    `).join('');
    return;
  }
  const { a, b } = totals();
  const w = winner();
  document.getElementById('winner-title').textContent = t('wins', { team: teamName(w) });
  document.getElementById('final-line').textContent = t('finalLine', {
    a, b, n: state.rounds.length
  });
  document.getElementById('final-list').innerHTML = state.rounds.map((r, i) => {
    const winA = r.a > r.b;
    const winB = r.b > r.a;
    return `
    <li class="history-item">
      <span class="history-round">${t('round')} ${i + 1}${isFlat(r) ? ` <span class="chip chip-flat">${t('flat')}</span>` : ''}</span>
      <span class="history-dealer">● ${playerName(roundDealer(i))}</span>
      <span class="history-score"><span class="${winA ? 'win-a' : ''}">${r.a}</span> – <span class="${winB ? 'win-b' : ''}">${r.b}</span>${r.mult > 1 ? ' ×' + r.mult : ''}</span>
      ${winA || winB ? `<span class="chip ${winA ? 'chip-a' : 'chip-b'}">${teamName(winA ? 'a' : 'b')}</span>` : ''}
    </li>
  `;
  }).join('');
}

function render() {
  applyStaticText();
  checkWin();
  document.getElementById('btn-clear').hidden = ['home', 'versions', 'soon', 'setup', 'dealer'].includes(state.phase);
  showView(state.phase);
  if (state.phase === 'soon') {
    document.getElementById('soon-text').textContent = t('soonText', { game: t(gameKey(state.game)) });
  }
  else if (state.phase === 'versions') renderVersions();
  else if (state.phase === 'setup') renderSetup();
  else if (state.phase === 'dealer') renderDealerPick();
  else if (state.phase === 'scoring') renderScoring();
  else if (state.phase === 'final') renderFinal();
}

function parsePoints(value) {
  if (value === '') return 0;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) return null;
  return n;
}

let confirmCallback = null;

function showConfirm(message, onOk) {
  document.getElementById('modal-text').textContent = message;
  confirmCallback = onOk;
  document.getElementById('modal').hidden = false;
}

function closeConfirm(accepted) {
  document.getElementById('modal').hidden = true;
  const cb = confirmCallback;
  confirmCallback = null;
  if (accepted && cb) cb();
}

function sessionHasScores() {
  return state.rounds.length > 0 || state.heartsRounds.length > 0;
}

function goHome() {
  if (state.phase === 'home') return;
  if (sessionHasScores()) {
    showConfirm(t('confirmLeave'), () => {
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState(state.lang);
      editingIndex = null;
      editingHearts = null;
      draftPoints = '';
      draftWinner = 'a';
      draftMult = MULT_STEPS[0];
      draftHearts = ['', '', '', ''];
      render();
    });
    return;
  }
  state.phase = 'home';
  save();
  render();
}

function bind() {
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      save();
      render();
    });
  });

  document.getElementById('btn-back').addEventListener('click', goHome);

  document.getElementById('modal-ok').addEventListener('click', () => closeConfirm(true));
  document.getElementById('modal-cancel').addEventListener('click', () => closeConfirm(false));
  document.getElementById('modal').addEventListener('click', ev => {
    if (ev.target === ev.currentTarget) closeConfirm(false);
  });

  document.getElementById('game-list').addEventListener('click', ev => {
    const card = ev.target.closest('[data-game]');
    if (!card) return;
    const start = () => {
      state.game = card.dataset.game;
      state.phase = state.game === 'manillen' ? 'versions' : (state.game === 'hartenjagen' ? 'setup' : 'soon');
      save();
      render();
    };
    if (sessionHasScores()) {
      showConfirm(t('confirmLeave'), start);
      return;
    }
    start();
  });

  document.querySelector('#view-versions .game-list').addEventListener('click', ev => {
    const card = ev.target.closest('[data-version]');
    if (!card) return;
    const start = () => {
      state.version = card.dataset.version;
      state.phase = 'setup';
      save();
      render();
    };
    if (sessionHasScores()) {
      showConfirm(t('confirmLeave'), start);
      return;
    }
    start();
  });

  const teamA = document.getElementById('input-teamA');
  const teamB = document.getElementById('input-teamB');
  teamA.addEventListener('input', () => { state.teamA = teamA.value; save(); renderSetup(); });
  teamB.addEventListener('input', () => { state.teamB = teamB.value; save(); renderSetup(); });

  PLAYER_INPUT_IDS.forEach((id, i) => {
    document.getElementById(id).addEventListener('input', ev => {
      state.players[i] = ev.target.value;
      save();
    });
  });

  HEARTS_INPUT_IDS.forEach((id, i) => {
    document.getElementById(id).addEventListener('input', ev => {
      state.players[i] = ev.target.value;
      save();
    });
  });

  const startGame = () => { state.phase = 'dealer'; save(); render(); };
  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-start-h').addEventListener('click', startGame);

  document.getElementById('dealer-pick').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-dealer]');
    if (!btn) return;
    state.firstDealer = Number(btn.dataset.dealer);
    state.phase = 'scoring';
    save();
    render();
  });

  const scorePoints = document.getElementById('input-points');
  scorePoints.addEventListener('input', () => { draftPoints = scorePoints.value; });

  document.getElementById('btn-win-a').addEventListener('click', () => { draftWinner = 'a'; render(); });
  document.getElementById('btn-win-b').addEventListener('click', () => { draftWinner = 'b'; render(); });
  document.getElementById('btn-win-flat').addEventListener('click', () => { draftWinner = 'flat'; render(); });

  document.getElementById('btn-mult').addEventListener('click', () => {
    const steps = multSteps();
    const next = steps.indexOf(draftMult) + 1;
    draftMult = steps[next % steps.length];
    render();
  });

  document.getElementById('btn-add').addEventListener('click', () => {
    let round;
    if (draftWinner === 'flat') {
      round = { a: 0, b: 0, mult: draftMult };
    } else {
      const pts = parsePoints(draftPoints);
      if (pts === null) {
        const hint = document.getElementById('hint');
        hint.hidden = false;
        hint.textContent = t('invalidPoints');
        return;
      }
      round = draftWinner === 'a'
        ? { a: pts, b: 0, mult: draftMult }
        : { a: 0, b: pts, mult: draftMult };
    }
    if (editingIndex === null) {
      state.rounds.push(round);
    } else {
      state.rounds[editingIndex] = round;
      editingIndex = null;
    }
    draftPoints = '';
    draftWinner = 'a';
    draftMult = MULT_STEPS[0];
    save();
    render();
  });

  HEARTS_POINT_INPUT_IDS.forEach((id, i) => {
    document.getElementById(id).addEventListener('input', ev => { draftHearts[i] = ev.target.value; });
  });

  document.getElementById('btn-add-h').addEventListener('click', () => {
    const points = draftHearts.map(parsePoints);
    if (points.some(p => p === null)) {
      const hint = document.getElementById('hint-h');
      hint.hidden = false;
      hint.textContent = t('invalidPoints');
      return;
    }
    const sum = points.reduce((a, b) => a + b, 0);
    if (sum !== 26) {
      const hint = document.getElementById('hint-h');
      hint.hidden = false;
      hint.textContent = t('heartsSum', { sum });
      return;
    }
    const shooters = points.map((p, i) => p > 0 ? i : -1).filter(i => i >= 0);
    if (shooters.length === 1 && points[shooters[0]] === 26 && points.every((p, i) => i === shooters[0] || p === 0)) {
      points.fill(26);
      points[shooters[0]] = 0;
    }
    const round = { points, dealer: (state.firstDealer + (editingHearts === null ? state.heartsRounds.length : editingHearts)) % 4 };
    if (editingHearts === null) {
      state.heartsRounds.push(round);
    } else {
      state.heartsRounds[editingHearts] = round;
      editingHearts = null;
    }
    draftHearts = ['', '', '', ''];
    save();
    render();
  });

  document.getElementById('history-list').addEventListener('click', ev => {
    const editBtn = ev.target.closest('[data-edit]');
    const deleteBtn = ev.target.closest('[data-delete]');
    const undoBtn = ev.target.closest('[data-undo-last]');
    if (undoBtn) {
      if (state.rounds.length === 0) return;
      state.rounds.pop();
      if (editingIndex === state.rounds.length) editingIndex = null;
      save();
      render();
    } else if (editBtn) {
      editingIndex = Number(editBtn.dataset.edit);
      const r = state.rounds[editingIndex];
      if (isFlat(r)) {
        draftWinner = 'flat';
        draftPoints = '';
      } else {
        draftWinner = r.a > 0 ? 'a' : 'b';
        draftPoints = String(r.a > 0 ? r.a : r.b);
      }
      draftMult = r.mult;
      render();
      document.getElementById('input-points').focus();
    } else if (deleteBtn) {
      const i = Number(deleteBtn.dataset.delete);
      state.rounds.splice(i, 1);
      if (editingIndex === i) {
        editingIndex = null;
        draftPoints = '';
        draftWinner = 'a';
        draftMult = MULT_STEPS[0];
      } else if (editingIndex !== null && editingIndex > i) {
        editingIndex--;
      }
      save();
      render();
    }
  });

  document.getElementById('history-list-h').addEventListener('click', ev => {
    const editBtn = ev.target.closest('[data-edit-h]');
    const deleteBtn = ev.target.closest('[data-delete-h]');
    const undoBtn = ev.target.closest('[data-undo-h]');
    if (undoBtn) {
      if (state.heartsRounds.length === 0) return;
      state.heartsRounds.pop();
      if (editingHearts === state.heartsRounds.length) editingHearts = null;
      save();
      render();
    } else if (editBtn) {
      editingHearts = Number(editBtn.dataset.edit);
      const r = state.heartsRounds[editingHearts];
      draftHearts = r.points.map(String);
      render();
      document.getElementById('input-hp1').focus();
    } else if (deleteBtn) {
      const i = Number(deleteBtn.dataset.delete);
      state.heartsRounds.splice(i, 1);
      if (editingHearts === i) {
        editingHearts = null;
        draftHearts = ['', '', '', ''];
      } else if (editingHearts !== null && editingHearts > i) {
        editingHearts--;
      }
      save();
      render();
    }
  });

  document.getElementById('btn-clear').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  document.getElementById('btn-new').addEventListener('click', () => {
    state.phase = 'setup';
    state.rounds = [];
    state.heartsRounds = [];
    editingIndex = null;
    editingHearts = null;
    draftPoints = '';
    draftWinner = 'a';
    draftMult = MULT_STEPS[0];
    draftHearts = ['', '', '', ''];
    save();
    render();
  });
}

bind();
render();
