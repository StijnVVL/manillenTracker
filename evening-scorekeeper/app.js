const STORAGE_KEY = 'manillen-evening-v1';
const WIN_THRESHOLD = 120;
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
  rounds: []
});

let state = load();
let draftPoints = '';
let draftWinner = 'a';
let draftMult = MULT_STEPS[0];
let editingIndex = null;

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

function totals() {
  return state.rounds.reduce(
    (t, r) => ({ a: t.a + r.a * r.mult, b: t.b + r.b * r.mult }),
    { a: 0, b: 0 }
  );
}

function dealerIndex() {
  return (state.firstDealer + state.rounds.length) % state.players.length;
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
  return game === 'suites-trixes' ? 'suites' : game;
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

function renderSetup() {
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

function renderVersions() {
  const selected = state.version || '4';
  document.querySelectorAll('#view-versions [data-version]').forEach(card => {
    card.classList.toggle('selected', card.dataset.version === selected);
  });
}

function renderDealerPick() {
  document.getElementById('dealer-pick').innerHTML = state.players.map((_, i) =>
    `<button class="btn btn-secondary btn-block" data-dealer="${i}">${playerName(i)}</button>`
  ).join('');
}

function renderScoring() {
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

function renderFinal() {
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
  document.getElementById('btn-clear').hidden = ['home', 'versions', 'setup', 'dealer'].includes(state.phase);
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
  if (value === '') return null;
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

function goHome() {
  if (state.phase === 'home') return;
  if (state.rounds.length > 0) {
    showConfirm(t('confirmLeave'), () => {
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState(state.lang);
      editingIndex = null;
      draftPoints = '';
      draftWinner = 'a';
      draftMult = MULT_STEPS[0];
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
    if (state.rounds.length > 0) {
      showConfirm(t('confirmLeave'), () => {
        state.game = card.dataset.game;
        state.phase = state.game === 'manillen' ? 'versions' : 'soon';
        save();
        render();
      });
      return;
    }
    state.game = card.dataset.game;
    state.phase = state.game === 'manillen' ? 'versions' : 'soon';
    save();
    render();
  });

  document.querySelector('#view-versions .game-list').addEventListener('click', ev => {
    const card = ev.target.closest('[data-version]');
    if (!card) return;
    if (state.rounds.length > 0) {
      showConfirm(t('confirmLeave'), () => {
        state.version = card.dataset.version;
        state.phase = 'setup';
        save();
        render();
      });
      return;
    }
    state.version = card.dataset.version;
    state.phase = 'setup';
    save();
    render();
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

  document.getElementById('btn-start').addEventListener('click', () => {
    state.phase = 'dealer';
    save();
    render();
  });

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

  document.getElementById('btn-clear').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  document.getElementById('btn-new').addEventListener('click', () => {
    state.phase = 'setup';
    state.rounds = [];
    editingIndex = null;
    draftPoints = '';
    draftWinner = 'a';
    draftMult = MULT_STEPS[0];
    save();
    render();
  });
}

bind();
render();
