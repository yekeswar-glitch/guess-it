const MAX_TURNS = 6;

const state = {
  authenticated: false,
  player: null,
  wordLength: 5,
  level: 1,
  turnsUsed: 0,
  guesses: [],
  incorrect: [],
  misplaced: [],
  isGameOver: false
};

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const guessInput = document.getElementById('guessInput');
const guessBtn = document.getElementById('guessBtn');
const newGameBtn = document.getElementById('newGameBtn');
const wordLengthValue = document.getElementById('wordLengthValue');
const turnsLeftValue = document.getElementById('turnsLeftValue');
const scoreValue = document.getElementById('scoreValue');
const highScoreValue = document.getElementById('highScoreValue');
const highestLevelValue = document.getElementById('highestLevelValue');
const winsValue = document.getElementById('winsValue');
const levelValue = document.getElementById('levelValue');
const incorrectListEl = document.getElementById('incorrectList');
const misplacedListEl = document.getElementById('misplacedList');
const keyboardEl = document.getElementById('keyboard');
const accountEl = document.getElementById('account');
const authModal = document.getElementById('authModal');
const authTitle = document.getElementById('authTitle');
const authForm = document.getElementById('authForm');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authCloseBtn = document.getElementById('authCloseBtn');
const authMessage = document.getElementById('authMessage');
const usernameInput = document.getElementById('usernameInput');
const passwordInput = document.getElementById('passwordInput');

let authMode = 'login';

function renderStats() {
  wordLengthValue.textContent = `${state.wordLength} letters`;
  levelValue.textContent = state.level;
  turnsLeftValue.textContent = `${Math.max(0, MAX_TURNS - state.turnsUsed)} turns left`;
  scoreValue.textContent = state.player?.current_score ?? 0;
  highScoreValue.textContent = state.player?.high_score ?? 0;
  highestLevelValue.textContent = state.player?.highest_level ?? 1;
  winsValue.textContent = state.player?.total_wins ?? 0;
  renderLetters(state.incorrect, incorrectListEl);
  renderLetters(state.misplaced, misplacedListEl);
}

function renderLetters(items, element) {
  if (!items.length) {
    element.innerHTML = '<span class="empty">None yet</span>';
    return;
  }
  element.innerHTML = `<div class="badges">${items.map((letter) => `<span class="badge">${letter}</span>`).join('')}</div>`;
}

function renderBoard() {
  const rows = [];
  for (let rowIndex = 0; rowIndex < MAX_TURNS; rowIndex += 1) {
    const guess = state.guesses[rowIndex];
    const cells = [];
    for (let colIndex = 0; colIndex < state.wordLength; colIndex += 1) {
      const letter = guess?.value?.[colIndex] || '';
      const result = guess?.result?.[colIndex] || '';
      cells.push(`<div class="cell ${result}">${letter}</div>`);
    }
    rows.push(`<div class="row" style="--columns:${state.wordLength}">${cells.join('')}</div>`);
  }
  boardEl.innerHTML = rows.join('');
}

function renderAccount() {
  if (!state.authenticated) {
    accountEl.innerHTML = `
      <button id="loginOpenBtn" class="secondary" type="button">Login</button>
      <button id="registerOpenBtn" class="primary" type="button">Create account</button>
    `;
    document.getElementById('loginOpenBtn').addEventListener('click', () => openAuth('login'));
    document.getElementById('registerOpenBtn').addEventListener('click', () => openAuth('register'));
    guessInput.disabled = true;
    guessBtn.disabled = true;
    return;
  }

  accountEl.innerHTML = `
    <div class="account-user">
      <span>${escapeHtml(state.player.username)}</span>
      <button id="logoutBtn" class="secondary" type="button">Logout</button>
    </div>
  `;
  document.getElementById('logoutBtn').addEventListener('click', logout);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function openAuth(mode) {
  authMode = mode;
  authTitle.textContent = mode === 'register' ? 'Create account' : 'Login';
  authSubmitBtn.textContent = mode === 'register' ? 'Create account' : 'Login';
  passwordInput.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
  authMessage.textContent = '';
  authModal.hidden = false;
  usernameInput.focus();
}

function closeAuth() {
  authModal.hidden = true;
  authForm.reset();
  authMessage.textContent = '';
}

async function authenticate(event) {
  event.preventDefault();
  authMessage.textContent = '';
  const endpoint = authMode === 'register' ? '/api/register' : '/api/login';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: usernameInput.value.trim(),
      password: passwordInput.value
    })
  });
  const data = await response.json();
  if (!response.ok) {
    authMessage.textContent = data.message || 'Could not complete that request.';
    return;
  }
  closeAuth();
  await loadSession();
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  state.authenticated = false;
  state.player = null;
  state.guesses = [];
  state.incorrect = [];
  state.misplaced = [];
  state.turnsUsed = 0;
  state.isGameOver = false;
  renderAccount();
  renderStats();
  renderBoard();
  statusEl.textContent = 'Log in or create an account to start playing.';
}

async function startGame(reset = false) {
  if (!state.authenticated) {
    statusEl.textContent = 'Log in or create an account to start playing.';
    return;
  }

  const response = await fetch('/api/new-game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reset })
  });
  const data = await response.json();
  if (!response.ok) {
    statusEl.textContent = data.message || 'Could not start a new game.';
    return;
  }

  state.wordLength = data.word_length;
  state.level = data.level;
  state.player = data.player;
  state.turnsUsed = 0;
  state.guesses = [];
  state.incorrect = [];
  state.misplaced = [];
  state.isGameOver = false;
  guessInput.disabled = false;
  guessBtn.disabled = false;
  guessInput.value = '';
  guessInput.maxLength = state.wordLength;
  guessInput.placeholder = `Enter a ${state.wordLength}-letter word`;
  guessInput.style.display = '';
  guessBtn.style.display = '';
  renderStats();
  renderBoard();
  statusEl.textContent = `Level ${state.level}: guess a ${state.wordLength}-letter word.`;
  guessInput.focus();
}

function applyGame(game) {
  if (!game) {
    return false;
  }
  state.wordLength = game.word_length;
  state.turnsUsed = game.turns_used;
  state.guesses = game.guesses;
  state.incorrect = game.incorrect;
  state.misplaced = game.misplaced;
  state.isGameOver = game.is_game_over;
  guessInput.disabled = state.isGameOver;
  guessBtn.disabled = state.isGameOver;
  guessInput.maxLength = state.wordLength;
  guessInput.placeholder = `Enter a ${state.wordLength}-letter word`;
  return true;
}

async function handleGuess() {
  if (!state.authenticated || state.isGameOver) {
    return;
  }
  const guess = guessInput.value.trim().toLowerCase();
  if (!guess) {
    statusEl.textContent = 'Please enter a word before submitting.';
    return;
  }
  if (guess.length !== state.wordLength || !/^[a-z]+$/.test(guess)) {
    statusEl.textContent = `Please enter a ${state.wordLength}-letter word using only letters.`;
    return;
  }

  const response = await fetch('/api/guess', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ guess })
  });
  const data = await response.json();
  if (!response.ok) {
    statusEl.textContent = data.message || 'There was a problem with that guess.';
    return;
  }

  state.guesses = data.guesses;
  state.turnsUsed = data.turns_used;
  state.incorrect = data.incorrect;
  state.misplaced = data.misplaced;
  state.player = data.player;
  state.level = data.level;
  renderStats();
  renderBoard();
  guessInput.value = '';

  if (data.won) {
    state.isGameOver = true;
    guessInput.disabled = true;
    guessBtn.disabled = true;
    statusEl.textContent = `Level complete! +${data.round_score} points. Starting level ${data.level}...`;
    setTimeout(() => startGame(false), 1200);
    return;
  }
  if (data.game_over) {
    state.isGameOver = true;
    guessInput.disabled = true;
    guessBtn.disabled = true;
    statusEl.textContent = `Game over! The word was ${data.answer}.`;
    return;
  }
  statusEl.textContent = `Misplaced: ${state.misplaced.join(', ') || 'None'} | Incorrect: ${state.incorrect.join(', ') || 'None'}`;
}

async function loadSession() {
  const response = await fetch('/api/me');
  const data = await response.json();
  state.authenticated = data.authenticated;
  state.player = data.player || null;
  renderAccount();

  if (!state.authenticated) {
    state.wordLength = 5;
    state.level = 1;
    renderStats();
    renderBoard();
    statusEl.textContent = 'Log in or create an account to start playing.';
    return;
  }

  state.level = state.player.current_level;
  if (applyGame(data.game)) {
    renderStats();
    renderBoard();
    if (state.isGameOver) {
      statusEl.textContent = 'This round is complete. Press New Game to play again.';
    } else {
      statusEl.textContent = `Welcome back, ${state.player.username}. Continue level ${state.level}.`;
    }
  } else {
    await startGame(false);
  }
}

guessBtn.addEventListener('click', handleGuess);
guessInput.addEventListener('input', () => {
  guessInput.value = guessInput.value.replace(/[^a-z]/gi, '').slice(0, state.wordLength).toLowerCase();
});
guessInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    handleGuess();
  }
});
newGameBtn.addEventListener('click', () => startGame(true));
authForm.addEventListener('submit', authenticate);
authCloseBtn.addEventListener('click', closeAuth);
authModal.addEventListener('click', (event) => {
  if (event.target === authModal) {
    closeAuth();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !authModal.hidden) {
    closeAuth();
  }
});

renderBoard();
renderStats();
loadSession();
