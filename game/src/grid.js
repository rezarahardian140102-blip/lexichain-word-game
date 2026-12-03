import { LETTER_WEIGHTS, MAX_WORD_LENGTH, SIZE, TILE_COLORS } from './config.js';
import { choose, chooseWeighted } from './random.js';

const VOWELS = [['A', 3], ['E', 5], ['I', 3], ['O', 3], ['U', 1]];

export function makeGrid(random) {
  const grid = Array.from({ length: SIZE * SIZE }, (_, id) => ({
    id,
    letter: chooseWeighted(random, LETTER_WEIGHTS),
    gold: false,
    color: choose(random, TILE_COLORS),
  }));
  let vowels = grid.filter((tile) => 'AEIOU'.includes(tile.letter)).length;
  while (vowels < 5) {
    const tile = grid[Math.floor(random() * grid.length)];
    if (!'AEIOU'.includes(tile.letter)) {
      tile.letter = chooseWeighted(random, VOWELS);
      vowels += 1;
    }
  }
  const goldA = Math.floor(random() * grid.length);
  let goldB = Math.floor(random() * grid.length);
  if (goldB === goldA) goldB = (goldB + 11) % grid.length;
  grid[goldA].gold = true;
  grid[goldB].gold = true;
  return grid;
}

export function refillPath(grid, path, random) {
  for (const index of path) {
    const tile = grid[index];
    tile.letter = chooseWeighted(random, LETTER_WEIGHTS);
    tile.gold = random() < 0.12;
    tile.color = choose(random, TILE_COLORS);
  }
  if (!grid.some((tile) => tile.gold)) grid[Math.floor(random() * grid.length)].gold = true;
}

export function isAdjacent(first, second) {
  const rowGap = Math.abs(Math.floor(first / SIZE) - Math.floor(second / SIZE));
  const columnGap = Math.abs((first % SIZE) - (second % SIZE));
  return first !== second && rowGap <= 1 && columnGap <= 1;
}

export function buildTrie(words) {
  const root = { next: Object.create(null), word: false };
  for (const word of words) {
    let branch = root;
    for (const letter of word.toUpperCase()) {
      branch.next[letter] ??= { next: Object.create(null), word: false };
      branch = branch.next[letter];
    }
    branch.word = true;
  }
  return root;
}

export function findPath(grid, word, trie) {
  const target = word.toUpperCase();
  if (!trie || !target.length || target.length > MAX_WORD_LENGTH) return null;
  const visited = new Set();
  const path = [];
  function walk(index, depth) {
    const tile = grid[index];
    if (tile.letter !== target[depth]) return false;
    const branch = depth === 0 ? trie.next[tile.letter] : trie;
    if (!branch && depth === 0) return false;
    visited.add(index);
    path.push(index);
    if (depth === target.length - 1) return true;
    for (const next of neighbors(index)) {
      if (!visited.has(next) && walk(next, depth + 1)) return true;
    }
    visited.delete(index);
    path.pop();
    return false;
  }
  for (let index = 0; index < grid.length; index += 1) {
    if (walk(index, 0)) return [...path];
  }
  return null;
}

function neighbors(index) {
  const row = Math.floor(index / SIZE);
  const column = index % SIZE;
  const result = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const x = column + dx;
      const y = row + dy;
      if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) result.push(y * SIZE + x);
    }
  }
  return result;
}

export function findCandidates(grid, trie, initialLetter = '', excluded = new Set()) {
  const found = new Map();
  const visited = new Set();
  const path = [];
  function walk(index, branch, word) {
    const tile = grid[index];
    const next = branch.next[tile.letter];
    if (!next) return;
    visited.add(index);
    path.push(index);
    const nextWord = word + tile.letter;
    if (next.word && nextWord.length >= 3 && !excluded.has(nextWord.toLowerCase())) {
      if (!found.has(nextWord)) found.set(nextWord, [...path]);
    }
    if (nextWord.length < MAX_WORD_LENGTH) {
      for (const adjacent of neighbors(index)) {
        if (!visited.has(adjacent)) walk(adjacent, next, nextWord);
      }
    }
    visited.delete(index);
    path.pop();
  }
  for (let index = 0; index < grid.length; index += 1) {
    if (!initialLetter || grid[index].letter === initialLetter.toUpperCase()) walk(index, trie, '');
  }
  return [...found].map(([word, indices]) => ({ word: word.toLowerCase(), path: indices }));
}
