const MAX_TURNS = 6;
const PROFILE_KEY = 'guess-it-static-profile';
const ROUND_KEY_PREFIX = 'guess-it-static-round:';

const words = {
  5: ['apple', 'beach', 'brain', 'bread', 'brick', 'candy', 'chair', 'chess', 'cloud', 'dance', 'dream', 'earth', 'flame', 'glass', 'grape', 'green', 'heart', 'honey', 'house', 'lemon', 'light', 'magic', 'mango', 'metal', 'money', 'music', 'ocean', 'olive', 'piano', 'plane', 'plant', 'point', 'queen', 'radio', 'river', 'shelf', 'smile', 'sound', 'space', 'spice', 'stone', 'store', 'sugar', 'table', 'teeth', 'tiger', 'train', 'water', 'whale', 'world'],
  6: ['artist', 'basket', 'bright', 'button', 'camera', 'castle', 'circle', 'coffee', 'desert', 'finger', 'forest', 'friend', 'garden', 'hammer', 'island', 'jacket', 'market', 'monkey', 'orange', 'parent', 'people', 'silver', 'simple', 'spring', 'street', 'summer', 'window', 'winter'],
  7: ['airport', 'another', 'battery', 'bicycle', 'blanket', 'captain', 'diamond', 'evening', 'freedom', 'history', 'journey', 'kitchen', 'library', 'machine', 'morning', 'picture', 'promise', 'rainbow', 'station', 'teacher', 'thunder'],
  8: ['backpack', 'birthday', 'building', 'calendar', 'champion', 'elephant', 'festival', 'football', 'language', 'mountain', 'notebook', 'painting', 'sunshine', 'treasure'],
  9: ['adventure', 'blueberry', 'chocolate', 'directory', 'education', 'wonderful'],
  10: ['basketball', 'friendship', 'strawberry', 'watermelon']
};
words[4] = ['blue', 'book', 'calm', 'dawn', 'echo', 'fish', 'game', 'glow', 'hope', 'jump', 'kind', 'moon', 'nest', 'play', 'road', 'star', 'tree', 'wind'];

const $ = (id) => document.getElementById(id);
const profileForm = $('profileForm');
const playerNameInput = $('playerName');
const profileNameEl = $('profileName');
const boardEl = $('board');
const statusEl = $('status');
const guessForm = $('guessForm');
const guessInput = $('guessInput');
const guessBtn = $('guessBtn');
const newGameBtn = $('newGameBtn');

let profileName = '';
let profile = null;
let round = null;

function normalizedName(name) {
  return name.trim().replace(/\s+/g, ' ').slice(0, 18);
}

function loadProfile(name) {
  const saved = localStorage.getItem(PROFILE_KEY);
  const profiles = saved ? JSON.parse(saved) : {};
  profile = profiles[name.toLowerCase()] || {
    name,
    level: 1,
    score: 0,
    highScore: 0,
    highestLevel: 1,
    wins: 0
  };
  profile.name = name;
  profileName = name;
  localStorage.setItem(PROFILE_KEY, JSON.stringify({
    ...profiles,
    [name.toLowerCase()]: profile
  }));
  profileNameEl.textContent = `Playing as ${name} · saved on this browser`;
  playerNameInput.value = name;
  loadRound();
  renderStats();
}

function saveProfile() {
  const profiles = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  profiles[profileName.toLowerCase()] = profile;
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
}

function wordLength() {
  return Math.min(4 + profile.level, 10);
}

function loadRound() {
  const saved = localStorage.getItem(ROUND_KEY_PREFIX + profileName.toLowerCase());
  if (saved) {
    try {
      round = JSON.parse(saved);
      if (round.word.length !== wordLength()) {
        round = null;
      }
    } catch {
      round = null;
    }
  }
  if (!round) startRound();
  guessInput.maxLength = wordLength();
  renderBoard();
  renderStats();
  if (round.isOver) {
    guessInput.disabled = true;
    guessBtn.disabled = true;
    statusEl.textContent = 'This round is complete. Start a new round when you’re ready.';
  } else {
    guessInput.disabled = false;
    guessBtn.disabled = false;
    statusEl.textContent = `Guess the ${wordLength()}-letter word in six tries.`;
  }
  newGameBtn.disabled = false;
}

function startRound() {
  const length = wordLength();
  const list = words[length];
  round = {
    word: list[Math.floor(Math.random() * list.length)],
    guesses: [],
    isOver: false
  };
  saveRound();
  renderBoard();
  renderStats();
  if (profile) {
    guessInput.disabled = false;
    guessBtn.disabled = false;
    guessInput.maxLength = length;
    guessInput.value = '';
    guessInput.placeholder = `Enter a ${length}-letter word`;
    statusEl.textContent = `Guess the ${length}-letter word in six tries.`;
    guessInput.focus();
  }
}

function saveRound() {
  if (profileName && round) {
    localStorage.setItem(ROUND_KEY_PREFIX + profileName.toLowerCase(), JSON.stringify(round));
  }
}

function evaluateGuess(guess, answer) {
  const result = Array(guess.length).fill('wrong');
  const remaining = {};
  for (let i = 0; i < guess.length; i += 1) {
    if (guess[i] === answer[i]) {
      result[i] = 'correct';
    } else {
      remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
    }
  }
  for (let i = 0; i < guess.length; i += 1) {
    if (result[i] === 'correct') continue;
    if (remaining[guess[i]] > 0) {
      result[i] = 'misplaced';
      remaining[guess[i]] -= 1;
    }
  }
  return result;
}

function renderBoard() {
  if (!round) {
    boardEl.innerHTML = '';
    return;
  }
  const length = round.word.length;
  const lastGuess = round.guesses[round.guesses.length - 1];
  const visibleGuess = guessInput.value
    ? { value: guessInput.value.toLowerCase(), result: [] }
    : lastGuess || { value: '', result: [] };
  boardEl.style.setProperty('--word-length', length);
  const cells = Array.from({ length }, (_, col) => {
    const letter = visibleGuess.value[col] || '';
    const result = visibleGuess.result[col] || '';
    return `<div class="tile ${result} ${letter ? 'filled' : ''}">${letter}</div>`;
  }).join('');
  boardEl.innerHTML = `<div class="board-row" style="--word-length:${length}">${cells}</div>`;
}

function renderStats() {
  $('levelValue').textContent = profile?.level ?? 1;
  $('roundTitle').textContent = profile ? `Level ${profile.level} challenge` : 'Your next word';
  $('wordLengthValue').textContent = profile ? `${wordLength()} letters` : '—';
  $('turnsLeftValue').textContent = round ? Math.max(0, MAX_TURNS - round.guesses.length) : MAX_TURNS;
  $('scoreValue').textContent = profile?.score ?? 0;
  $('highScoreValue').textContent = profile?.highScore ?? 0;
  $('highestLevelValue').textContent = profile?.highestLevel ?? 1;
  $('winsValue').textContent = profile?.wins ?? 0;
  renderLetterClues();
}

function renderLetterClues() {
  const priorities = { wrong: 1, misplaced: 2, correct: 3 };
  const knownLetters = new Map();
  for (const guess of round?.guesses || []) {
    for (let index = 0; index < guess.value.length; index += 1) {
      const letter = guess.value[index];
      const result = guess.result[index];
      if ((priorities[result] || 0) > (priorities[knownLetters.get(letter)] || 0)) {
        knownLetters.set(letter, result);
      }
    }
  }

  const groups = {
    correctLetters: 'correct',
    misplacedLetters: 'misplaced',
    incorrectLetters: 'wrong'
  };
  for (const [elementId, result] of Object.entries(groups)) {
    const letters = [...knownLetters]
      .filter(([, status]) => status === result)
      .map(([letter]) => letter)
      .sort();
    $(elementId).innerHTML = letters.length
      ? letters.map((letter) => `<span class="clue-badge">${letter.toUpperCase()}</span>`).join('')
      : '<span class="clue-empty">None yet</span>';
  }
}

function submitGuess(event) {
  event.preventDefault();
  if (!profile || !round || round.isOver) return;
  const guess = guessInput.value.trim().toLowerCase();
  if (!/^[a-z]+$/.test(guess) || guess.length !== wordLength()) {
    statusEl.textContent = `Enter a ${wordLength()}-letter word using letters only.`;
    return;
  }
  if (round.guesses.some((item) => item.value === guess)) {
    statusEl.textContent = 'You already tried that word. Try another.';
    return;
  }

  const result = evaluateGuess(guess, round.word);
  round.guesses.push({ value: guess, result });
  guessInput.value = '';

  if (guess === round.word) {
    const points = wordLength() * 100 + (MAX_TURNS - round.guesses.length) * 25;
    profile.score += points;
    profile.highScore = Math.max(profile.highScore, profile.score);
    profile.wins += 1;
    profile.level += 1;
    profile.highestLevel = Math.max(profile.highestLevel, profile.level);
    round.isOver = true;
    statusEl.textContent = `Solved! +${points} points. You reached level ${profile.level}.`;
  } else if (round.guesses.length >= MAX_TURNS) {
    round.isOver = true;
    statusEl.textContent = `Out of guesses. The word was ${round.word.toUpperCase()}.`;
  } else {
    statusEl.textContent = 'Not quite—check the tile colors and try again.';
  }

  saveProfile();
  saveRound();
  renderBoard();
  renderStats();
  if (round.isOver) {
    guessInput.disabled = true;
    guessBtn.disabled = true;
  }
}

profileForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = normalizedName(playerNameInput.value);
  if (!name) return;
  loadProfile(name);
});

guessForm.addEventListener('submit', submitGuess);
guessInput.addEventListener('input', () => {
  guessInput.value = guessInput.value.replace(/[^a-z]/gi, '').slice(0, wordLength()).toLowerCase();
  renderBoard();
});
newGameBtn.addEventListener('click', () => {
  if (profile) startRound();
});

const previousName = localStorage.getItem('guess-it-active-profile') || '';
if (previousName) {
  playerNameInput.value = previousName;
  loadProfile(previousName);
}

profileForm.addEventListener('submit', () => {
  const name = normalizedName(playerNameInput.value);
  if (name) localStorage.setItem('guess-it-active-profile', name);
});
