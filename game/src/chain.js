import { FIRST_TARGET, LETTER_POINTS, MAX_MULTIPLIER, ROUND_SECONDS } from './config.js';
import { findPath, isAdjacent, makeGrid, refillPath } from './grid.js';
import { WORD_SET } from './words.js';

export function createGame(random, seed) {
  let randomSource = random;
  const state = {
    seed,
    screen: 'title',
    grid: makeGrid(randomSource),
    selected: [],
    found: [],
    foundSet: new Set(),
    score: 0,
    target: FIRST_TARGET,
    level: 1,
    timeLeft: ROUND_SECONDS,
    chainCount: 0,
    lastLetter: '',
    bestWord: '',
    feedback: 'Find your first word.',
    feedbackKind: 'calm',
    popup: '',
    popupUntil: 0,
    levelNote: '',
    levelNoteUntil: 0,
    roundStartedAt: 0,
  };

  function reset(nextSeed = seed, nextRandom = random) {
    randomSource = nextRandom;
    state.seed = nextSeed;
    state.grid = makeGrid(nextRandom);
    state.selected = [];
    state.found = [];
    state.foundSet = new Set();
    state.score = 0;
    state.target = FIRST_TARGET;
    state.level = 1;
    state.timeLeft = ROUND_SECONDS;
    state.chainCount = 0;
    state.lastLetter = '';
    state.bestWord = '';
    state.feedback = 'Find your first word.';
    state.feedbackKind = 'calm';
    state.popup = '';
    state.popupUntil = 0;
    state.levelNote = '';
    state.levelNoteUntil = 0;
    state.roundStartedAt = 0;
    state.screen = 'play';
  }

  function submit() {
    const path = [...state.selected];
    const word = path.map((index) => state.grid[index].letter).join('').toLowerCase();
    if (path.length < 3) return fail('Use at least 3 tiles to make a word.');
    if (!WORD_SET.has(word)) return fail('Not in the dictionary. Try a familiar word.');
    if (state.foundSet.has(word)) return fail(`${word.toUpperCase()} is already in your chain.`);
    if (state.lastLetter && word[0] !== state.lastLetter.toLowerCase()) {
      return fail(`Chain rule: your word must start with ${state.lastLetter}.`);
    }
    for (let index = 1; index < path.length; index += 1) {
      if (!isAdjacent(path[index - 1], path[index])) return fail('Tiles must touch, even diagonally.');
    }
    const unique = new Set(path);
    if (unique.size !== path.length) return fail('Use each tile only once in a word.');

    let raw = 0;
    for (const index of path) {
      const tile = state.grid[index];
      raw += LETTER_POINTS[tile.letter] * (tile.gold ? 2 : 1);
    }
    const lengthBonus = Math.max(0, path.length - 3) * 3;
    state.chainCount += 1;
    const multiplier = Math.min(MAX_MULTIPLIER, state.chainCount);
    const points = (raw + lengthBonus) * multiplier;
    state.score += points;
    state.found.unshift({ word, points, multiplier, length: path.length });
    state.foundSet.add(word);
    if (word.length > state.bestWord.length) state.bestWord = word;
    state.lastLetter = word.at(-1).toUpperCase();
    state.selected = [];
    state.feedback = `${word.toUpperCase()} lands for ${points} points · ${multiplier}× chain`;
    state.feedbackKind = 'good';
    state.popup = `+${points}`;
    state.popupUntil = performance.now() + 1150;
    if (state.score >= state.target) {
      state.level += 1;
      state.target = Math.ceil(state.target * 1.6);
      state.timeLeft += 10;
      state.grid = makeGrid(randomSource);
      state.levelNote = `LEVEL ${state.level} · fresh grid · +10 seconds`;
      state.levelNoteUntil = performance.now() + 8500;
    } else {
      refillPath(state.grid, path, randomSource);
    }
    return { ok: true, word, points, multiplier, level: state.level };
  }

  function fail(message) {
    state.feedback = message;
    state.feedbackKind = 'bad';
    state.popup = '';
    state.selected = [];
    return { ok: false, message };
  }

  function tick(seconds) {
    if (state.screen !== 'play') return;
    state.timeLeft = Math.max(0, state.timeLeft - seconds);
    if (state.timeLeft === 0) state.screen = 'over';
  }

  function pickTile(index) {
    const prior = state.selected;
    if (prior.at(-1) === index) {
      prior.pop();
      return { ok: true };
    }
    if (prior.includes(index)) return fail('That tile is already used in this word.');
    if (prior.length && !isAdjacent(prior.at(-1), index)) return fail('Choose a tile beside the last one.');
    if (prior.length >= 8) return fail('Words can be up to 8 letters long.');
    prior.push(index);
    state.feedback = state.lastLetter
      ? `Keep the chain alive: start with ${state.lastLetter}.`
      : 'Keep tracing, then submit your word.';
    state.feedbackKind = 'calm';
    return { ok: true };
  }

  function clearWord() {
    state.selected = [];
    if (state.feedbackKind === 'bad') state.feedbackKind = 'calm';
  }

  function undoTile() {
    state.selected.pop();
  }

  function reportInvalid(message) {
    state.feedback = message;
    state.feedbackKind = 'bad';
    state.popup = '';
  }

  function snapshot() {
    return {
      randomState: randomSource.snapshot(),
      seed: state.seed,
      screen: state.screen,
      grid: state.grid.map((tile) => ({ ...tile })),
      selected: [...state.selected],
      found: state.found.map((word) => ({ ...word })),
      foundWords: [...state.foundSet],
      score: state.score,
      target: state.target,
      level: state.level,
      timeLeft: state.timeLeft,
      chainCount: state.chainCount,
      lastLetter: state.lastLetter,
      bestWord: state.bestWord,
      feedback: state.feedback,
      feedbackKind: state.feedbackKind,
      popup: state.popup,
      popupUntil: state.popupUntil,
      levelNote: state.levelNote,
      levelNoteUntil: state.levelNoteUntil,
      roundStartedAt: state.roundStartedAt,
    };
  }

  function restore(saved) {
    randomSource.restore(saved.randomState);
    Object.assign(state, {
      seed: saved.seed,
      screen: saved.screen,
      grid: saved.grid.map((tile) => ({ ...tile })),
      selected: [...saved.selected],
      found: saved.found.map((word) => ({ ...word })),
      foundSet: new Set(saved.foundWords),
      score: saved.score,
      target: saved.target,
      level: saved.level,
      timeLeft: saved.timeLeft,
      chainCount: saved.chainCount,
      lastLetter: saved.lastLetter,
      bestWord: saved.bestWord,
      feedback: saved.feedback,
      feedbackKind: saved.feedbackKind,
      popup: saved.popup,
      popupUntil: saved.popupUntil,
      levelNote: saved.levelNote,
      levelNoteUntil: saved.levelNoteUntil,
      roundStartedAt: saved.roundStartedAt,
    });
  }

  function setFinished() {
    state.screen = 'over';
    state.timeLeft = 0;
  }

  return { state, reset, submit, tick, pickTile, clearWord, undoTile, reportInvalid, snapshot, restore, setFinished, findPath };
}
