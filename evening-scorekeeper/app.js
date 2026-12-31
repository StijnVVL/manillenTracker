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
  heartsRounds: [],
  met3Rounds: []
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
    if (!Array.isArray(s.players) || s.players.length === 0) s.players = defaultState(s.lang).players;
    const expectedPlayers = (s.game === 'manillen' && s.version === '3') ? 3 : 4;
    while (s.players.length > expectedPlayers) s.players.pop();
    while (s.players.length < expectedPlayers) s.players.push(I18N[s.lang].player.replace('{n}', s.players.length + 1));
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
    if (!Array.isArray(s.met3Rounds)) s.met3Rounds = [];
    s.met3Rounds = s.met3Rounds.map(r => ({
      outcome: ['trump', 'opponents', 'flat'].includes(r.outcome) ? r.outcome : (r.outcome === 'dealer' ? 'trump' : 'trump'),
      points: Number.isInteger(r.points) && r.points >= 0 ? r.points : 0,
      mult: MULT_STEPS.includes(r.mult) ? r.mult : 1,
      trumpMaker: Number.isInteger(r.trumpMaker) ? r.trumpMaker % 3 : 0,
      dealer: Number.isInteger(r.dealer) ? r.dealer % 3 : 0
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

function isMet3() {
  return state.game === 'manillen' && state.version === '3';
}

function met3Totals() {
  const t = state.players.map(() => 0);
  state.met3Rounds.forEach(r => {
    if (r.outcome === 'trump') {
      t[r.trumpMaker] += r.points * r.mult;
    } else if (r.outcome === 'opponents') {
      state.players.forEach((_, i) => { if (i !== r.trumpMaker) t[i] += r.points * r.mult; });
    }
  });
  return t;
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
  if (isHearts()) return state.heartsRounds.length;
  if (isMet3()) return state.met3Rounds.length;
  return state.rounds.length;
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
  } else if (isMet3()) {
    if (met3Totals().some(p => p > WIN_THRESHOLD)) state.phase = 'final';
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
const MET3_INPUT_IDS = ['input-m1', 'input-m2', 'input-m3'];

function renderSetup() {
  const hearts = isHearts();
  const met3 = isMet3();
  document.getElementById('setup-manillen').hidden = hearts || met3;
  document.getElementById('setup-hearts').hidden = !hearts;
  document.getElementById('setup-met3').hidden = !met3;
  if (met3) {
    MET3_INPUT_IDS.forEach((id, i) => {
      const input = document.getElementById(id);
      document.getElementById('label-' + id.slice(6)).textContent = t('player', { n: i + 1 });
      if (document.activeElement !== input) input.value = state.players[i] || '';
    });
    return;
  }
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
  const hearts = isHearts();
  const met3 = isMet3();
  document.getElementById('scoring-manillen').hidden = hearts || met3;
  document.getElementById('scoring-hearts').hidden = !hearts;
  document.getElementById('scoring-met3').hidden = !met3;
  if (hearts) renderScoringHearts();
  else if (met3) renderScoringMet3();
  else renderScoringManillen();
}

let draftM3Points = '';
let draftM3Outcome = 'trump';
let draftM3Trump = null;
let draftM3Mult = 1;
let editingM3 = null;

function renderScoringMet3() {
  const totals3 = met3Totals();
  const dealer = dealerIndex();
  document.getElementById('score-grid-m3').innerHTML = state.players.map((_, i) =>
    `<div class="score-cell"><div class="score score-h${i}">${totals3[i]}</div><div class="team-name">${playerName(i)}${i === dealer ? ' ●' : ''}</div></div>`
  ).join('');
  document.getElementById('chip-round-m3').textContent = `${t('round')} ${state.met3Rounds.length + 1} · ${playerName(dealer)} ${t('deals')}`;

  if (!Number.isInteger(draftM3Trump) || draftM3Trump < 0 || draftM3Trump >= state.players.length) draftM3Trump = dealer;
  state.players.forEach((_, i) => {
    document.getElementById('btn-trump-' + i).textContent = playerName(i) + (draftM3Trump === i ? ' ♛' : '');
    document.getElementById('btn-trump-' + i).classList.toggle('selected', draftM3Trump === i);
  });

  const input = document.getElementById('input-points-m3');
  if (document.activeElement !== input) input.value = draftM3Points;
  document.getElementById('btn-out-trump').classList.toggle('selected', draftM3Outcome === 'trump');
  document.getElementById('btn-out-opp').classList.toggle('selected', draftM3Outcome === 'opponents');
  document.getElementById('btn-out-flat').classList.toggle('selected', draftM3Outcome === 'flat');

  const steps = multSteps3();
  if (!steps.includes(draftM3Mult)) draftM3Mult = steps[0];
  [1, 2, 4].forEach(m => {
    const btn = document.getElementById('btn-mult-' + m);
    btn.classList.toggle('selected', draftM3Mult === m);
    btn.disabled = !steps.includes(m);
  });

  updateScoreCalcM3();
  document.getElementById('btn-add-m3').textContent = editingM3 === null
    ? t('addRound')
    : t('saveRound', { n: editingM3 + 1 });

  const hint = document.getElementById('hint-m3');
  const forcedDouble = editingM3 === null && state.met3Rounds.length > 0 && state.met3Rounds[state.met3Rounds.length - 1].outcome === 'flat';
  hint.hidden = !forcedDouble;
  if (forcedDouble) hint.textContent = t('flatNext');

  document.getElementById('no-rounds-m3').hidden = state.met3Rounds.length > 0;
  document.getElementById('history-list-m3').innerHTML = state.met3Rounds.map((r, i) => {
    const scoreText = r.outcome === 'flat'
      ? t('flat')
      : `${r.points}${r.mult > 1 ? ' ×' + r.mult : ''}`;
    const winnerChip = r.outcome === 'flat'
      ? ''
      : `<span class="chip ${r.outcome === 'trump' ? 'chip-a' : 'chip-b'}">${r.outcome === 'trump' ? playerName(r.trumpMaker) : t('outcomeOpp')}</span>`;
    return `
    <li class="history-item">
      <details class="round-details">
        <summary class="round-summary">
          <span class="history-round">${t('round')} ${i + 1}</span>
          <span class="history-score">${scoreText}</span>
          ${winnerChip}
        </summary>
        <div class="round-body">
          <div class="round-meta">
            <span class="history-dealer">● ${playerName(r.dealer)}</span>
            <span class="history-dealer">♛ ${playerName(r.trumpMaker)}</span>
          </div>
          <div class="round-actions">
            <button class="mini-btn" data-edit-m3="${i}">${t('edit')}</button>
            <button class="mini-btn danger" data-delete-m3="${i}">${t('delete')}</button>
            ${i === state.met3Rounds.length - 1 ? `<button class="mini-btn danger" data-undo-m3>${t('undoLast')}</button>` : ''}
          </div>
        </div>
      </details>
    </li>
  `;
  }).join('');
}

function updateScoreCalc() {
  const calc = document.getElementById('score-calc');
  const draftPts = parsePoints(draftPoints);
  if (draftMult > 1 && draftPoints !== '' && draftPts !== null) {
    calc.hidden = false;
    calc.textContent = `${draftPts} × ${draftMult} = ${draftPts * draftMult}`;
  } else {
    calc.hidden = true;
  }
}

function updateScoreCalcM3() {
  const calc = document.getElementById('score-calc-m3');
  const draftPts = parsePoints(draftM3Points);
  if (draftM3Mult > 1 && draftM3Points !== '' && draftPts !== null) {
    calc.hidden = false;
    calc.textContent = `${draftPts} × ${draftM3Mult} = ${draftPts * draftM3Mult}`;
  } else {
    calc.hidden = true;
  }
}

function multSteps3() {
  const prevFlat = editingM3 !== null
    ? editingM3 > 0 && state.met3Rounds[editingM3 - 1].outcome === 'flat'
    : state.met3Rounds.length > 0 && state.met3Rounds[state.met3Rounds.length - 1].outcome === 'flat';
  return prevFlat ? [2, 4] : MULT_STEPS;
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
    `<span class="dealer-item team-${i % 2 === 0 ? 'a' : 'b'}${i === dealer ? ' dealer' : ''}">${i === dealer ? '●' : '○'} ${playerName(i)}</span>`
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
  [1, 2, 4].forEach(m => {
    const btn = document.getElementById('btn-mult4-' + m);
    btn.classList.toggle('selected', draftMult === m);
    btn.disabled = !steps.includes(m);
  });

  updateScoreCalc();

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
  if (isMet3()) {
    const totals3 = met3Totals();
    const winIdx = totals3.indexOf(Math.max(...totals3));
    document.getElementById('winner-title').textContent = t('wins', { team: playerName(winIdx) });
    document.getElementById('final-line').textContent = t('met3Final', {
      player: playerName(winIdx), pts: totals3[winIdx], n: state.met3Rounds.length
    });
    document.getElementById('final-list').innerHTML = state.met3Rounds.map((r, i) => `
      <li class="history-item">
        <span class="history-round">${t('round')} ${i + 1}</span>
        <span class="history-dealer">● ${playerName(r.dealer)}</span>
        <span class="history-dealer">♛ ${playerName(r.trumpMaker)}</span>
        <span class="history-score">${r.outcome === 'flat' ? t('flat') : r.points + (r.mult > 1 ? ' ×' + r.mult : '')}</span>
      </li>
    `).join('');
    return;
  }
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
  return state.rounds.length > 0 || state.heartsRounds.length > 0 || state.met3Rounds.length > 0;
}

function goHome() {
  if (state.phase === 'home') return;
  if (sessionHasScores()) {
    showConfirm(t('confirmLeave'), () => {
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState(state.lang);
      editingIndex = null;
      editingHearts = null;
      editingM3 = null;
      draftPoints = '';
      draftWinner = 'a';
      draftMult = MULT_STEPS[0];
      draftHearts = ['', '', '', ''];
      draftM3Points = '';
      draftM3Outcome = 'trump';
      draftM3Mult = MULT_STEPS[0];
      draftM3Trump = null;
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
      if (state.version === '3') {
        while (state.players.length > 3) state.players.pop();
        while (state.players.length < 3) state.players.push(I18N[state.lang].player.replace('{n}', state.players.length + 1));
      }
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

  MET3_INPUT_IDS.forEach((id, i) => {
    document.getElementById(id).addEventListener('input', ev => {
      state.players[i] = ev.target.value;
      save();
    });
  });

  const startGame = () => { state.phase = 'dealer'; save(); render(); };
  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-start-h').addEventListener('click', startGame);
  document.getElementById('btn-start-m3').addEventListener('click', startGame);

  document.getElementById('dealer-pick').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-dealer]');
    if (!btn) return;
    state.firstDealer = Number(btn.dataset.dealer);
    draftM3Trump = null;
    state.phase = 'scoring';
    save();
    render();
  });

  const scorePoints = document.getElementById('input-points');
  scorePoints.addEventListener('input', () => { draftPoints = scorePoints.value; updateScoreCalc(); });

  document.getElementById('btn-win-a').addEventListener('click', () => { draftWinner = 'a'; render(); });
  document.getElementById('btn-win-b').addEventListener('click', () => { draftWinner = 'b'; render(); });
  document.getElementById('btn-win-flat').addEventListener('click', () => { draftWinner = 'flat'; render(); });

  [1, 2, 4].forEach(m => {
    document.getElementById('btn-mult4-' + m).addEventListener('click', () => { draftMult = m; render(); });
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

  const pointsM3 = document.getElementById('input-points-m3');
  pointsM3.addEventListener('input', () => { draftM3Points = pointsM3.value; updateScoreCalcM3(); });

  [0, 1, 2].forEach(i => {
    document.getElementById('btn-trump-' + i).addEventListener('click', () => { draftM3Trump = i; render(); });
  });
  document.getElementById('btn-out-trump').addEventListener('click', () => { draftM3Outcome = 'trump'; render(); });
  document.getElementById('btn-out-opp').addEventListener('click', () => { draftM3Outcome = 'opponents'; render(); });
  document.getElementById('btn-out-flat').addEventListener('click', () => { draftM3Outcome = 'flat'; render(); });

  [1, 2, 4].forEach(m => {
    document.getElementById('btn-mult-' + m).addEventListener('click', () => { draftM3Mult = m; render(); });
  });

  document.getElementById('btn-add-m3').addEventListener('click', () => {
    const pts = parsePoints(draftM3Points);
    if (pts === null) {
      const hint = document.getElementById('hint-m3');
      hint.hidden = false;
      hint.textContent = t('invalidPoints');
      return;
    }
    const round = {
      outcome: draftM3Outcome,
      points: pts,
      mult: draftM3Mult,
      trumpMaker: draftM3Trump,
      dealer: (state.firstDealer + (editingM3 === null ? state.met3Rounds.length : editingM3)) % state.players.length
    };
    if (editingM3 === null) {
      state.met3Rounds.push(round);
    } else {
      state.met3Rounds[editingM3] = round;
      editingM3 = null;
    }
    draftM3Points = '';
    draftM3Outcome = 'trump';
    draftM3Mult = MULT_STEPS[0];
    draftM3Trump = null;
    save();
    render();
  });

  document.getElementById('history-list-m3').addEventListener('click', ev => {
    const editBtn = ev.target.closest('[data-edit-m3]');
    const deleteBtn = ev.target.closest('[data-delete-m3]');
    const undoBtn = ev.target.closest('[data-undo-m3]');
    if (undoBtn) {
      if (state.met3Rounds.length === 0) return;
      state.met3Rounds.pop();
      if (editingM3 === state.met3Rounds.length) editingM3 = null;
      save();
      render();
    } else if (editBtn) {
      editingM3 = Number(editBtn.dataset.editM3);
      const r = state.met3Rounds[editingM3];
      draftM3Outcome = r.outcome;
      draftM3Points = String(r.points);
      draftM3Mult = r.mult;
      draftM3Trump = r.trumpMaker;
      render();
      document.getElementById('input-points-m3').focus();
    } else if (deleteBtn) {
      const i = Number(deleteBtn.dataset.deleteM3);
      state.met3Rounds.splice(i, 1);
      if (editingM3 === i) {
        editingM3 = null;
        draftM3Points = '';
        draftM3Outcome = 'trump';
        draftM3Mult = MULT_STEPS[0];
      } else if (editingM3 !== null && editingM3 > i) {
        editingM3--;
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
    state.met3Rounds = [];
    editingIndex = null;
    editingHearts = null;
    editingM3 = null;
    draftM3Points = '';
    draftM3Outcome = 'trump';
    draftM3Mult = MULT_STEPS[0];
    draftM3Trump = null;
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
