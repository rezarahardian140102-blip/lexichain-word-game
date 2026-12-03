import { BEST_KEY } from './config.js';
import { createGame } from './chain.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const requestedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const startingSeed = Number.isInteger(requestedSeed) ? requestedSeed >>> 0 : Math.floor(Math.random() * 0xffffffff);
let seed = startingSeed;
const random = createRandom(seed);
const game = createGame(random, seed);
const renderer = createRenderer(game.state);

function newSeed() {
  return Math.floor(Math.random() * 0xffffffff);
}

function startRound() {
  seed = newSeed();
  game.reset(seed, createRandom(seed));
  renderer.draw();
}

if (shot) {
  stageShot(shot, game);
  let paints = 0;
  const paintShot = () => {
    renderer.draw(performance.now());
    paints += 1;
    if (paints < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintShot);
} else {
  const audio = createAudio();
  bindInput(game, renderer, audio, startRound);
  renderer.draw();
  let previous = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - previous) / 1000, 0.25);
    previous = now;
    if (!document.hidden) game.tick(elapsed);
    if (game.state.screen === 'over' && game.state.score > readBest()) saveBest(game.state.score);
    renderer.draw(now);
  }
  document.addEventListener('visibilitychange', () => { previous = performance.now(); });
  requestAnimationFrame(frame);
}

function readBest() {
  try { return Number.parseInt(localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}

function saveBest(score) {
  try { localStorage.setItem(BEST_KEY, String(score)); }
  catch { /* The round is complete even when storage is unavailable. */ }
}
