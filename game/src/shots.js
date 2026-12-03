import { WORDS } from './words.js';
import { buildTrie, findCandidates, findPath } from './grid.js';
import { createRandom } from './random.js';

const trie = buildTrie(WORDS);

function candidateWorth(state, candidate, futureStarts) {
  let letters = 0;
  for (const index of candidate.path) {
    const tile = state.grid[index];
    const rare = 'JQXZKV'.includes(tile.letter) ? 3 : 'FHWMY'.includes(tile.letter) ? 2 : 1;
    letters += rare * (tile.gold ? 2 : 1);
  }
  return candidate.word.length * 12 + letters + (futureStarts[candidate.word.at(-1)] ?? 0) * 6;
}

function rankedWords(state) {
  const all = findCandidates(state.grid, trie, '', state.foundSet);
  const futureStarts = Object.create(null);
  for (const candidate of all) futureStarts[candidate.word[0]] = (futureStarts[candidate.word[0]] ?? 0) + 1;
  const next = state.lastLetter ? all.filter((candidate) => candidate.word[0].toUpperCase() === state.lastLetter) : all;
  return next.sort((a, b) => candidateWorth(state, b, futureStarts) - candidateWorth(state, a, futureStarts) || a.word.localeCompare(b.word));
}

function makeMove(game, candidate) {
  for (const index of candidate.path) game.pickTile(index);
  return game.submit();
}

function searchChain(game, depth, budget = { visits: 0 }, requireNext = false) {
  if (depth === 0) return !requireNext || rankedWords(game.state).length ? [] : null;
  const choices = rankedWords(game.state).slice(0, depth >= 4 ? 12 : 28);
  for (const candidate of choices) {
    budget.visits += 1;
    if (budget.visits > 4500) return null;
    const before = game.snapshot();
    const result = makeMove(game, candidate);
    let continuation = null;
    if (result.ok) continuation = searchChain(game, depth - 1, budget, requireNext);
    game.restore(before);
    if (continuation) return [{ word: candidate.word, path: candidate.path }, ...continuation];
  }
  return null;
}

function findChain(game, preferredLength) {
  for (let length = preferredLength; length >= 2; length -= 1) {
    const path = searchChain(game, length);
    if (path) return path;
  }
  return [];
}

function playChain(game, chain) {
  const played = [];
  for (const step of chain) {
    const current = findPath(game.state.grid, step.word, trie);
    if (!current) break;
    const result = makeMove(game, { word: step.word, path: current });
    if (!result.ok) break;
    played.push(result.word);
    game.tick(5.8);
  }
  return played;
}

/** Build each still frame with real dictionary matches and real successful submissions. */
export function stageShot(name, game) {
  const state = game.state;
  game.reset(state.seed, createRandom(state.seed));
  if (name !== 'play' && name !== 'end') {
    state.screen = 'title';
    return { screen: 'title' };
  }

  if (name === 'play') {
    let chain = null;
    for (let length = 4; length >= 2 && !chain; length -= 1) {
      chain = searchChain(game, length, { visits: 0 }, true);
    }
    if (!chain) chain = findChain(game, 3);
    playChain(game, chain);
    const next = rankedWords(state)[0];
    if (next) for (const index of next.path) game.pickTile(index);
    if (state.timeLeft > 95) game.tick(Math.max(24, 120 - state.timeLeft));
    state.screen = 'play';
    return { screen: 'play' };
  }

  const chain = findChain(game, 5);
  playChain(game, chain);
  let turns = 0;
  while (state.screen === 'play' && turns < 50) {
    const next = rankedWords(state)[0];
    if (next) {
      const result = makeMove(game, next);
      if (result.ok) {
        game.tick(Math.min(7.2, state.timeLeft));
        turns += 1;
        continue;
      }
    }
    game.tick(Math.min(9, state.timeLeft));
    turns += 1;
  }
  if (state.screen !== 'over') game.setFinished();
  return { screen: 'over' };
}
