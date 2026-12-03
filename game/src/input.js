import { isAdjacent } from './grid.js';

export function bindInput(game, renderer, audio, startRound) {
  const { state } = game;
  const paint = () => renderer.draw(performance.now());
  const chooseTile = (index) => {
    const result = game.pickTile(index);
    if (result.ok) audio.select();
    else audio.error();
    paint();
  };
  const submit = () => {
    const result = game.submit();
    if (result.ok) {
      if (result.level > Number(document.getElementById('levelLabel').textContent)) audio.level();
      else audio.success();
    } else audio.error();
    paint();
  };

  document.getElementById('tiles').addEventListener('click', (event) => {
    const tile = event.target.closest('[data-tile]');
    if (tile && state.screen === 'play') chooseTile(Number(tile.dataset.tile));
  });
  document.getElementById('submitButton').addEventListener('click', submit);
  document.getElementById('clearButton').addEventListener('click', () => { game.clearWord(); paint(); });
  document.getElementById('startButton').addEventListener('click', startRound);
  document.getElementById('againButton').addEventListener('click', startRound);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if ((state.screen === 'title' || state.screen === 'over') && event.key === 'Enter') {
      event.preventDefault();
      startRound();
      return;
    }
    if (state.screen !== 'play') return;
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      game.clearWord();
      paint();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      game.undoTile();
      paint();
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      const letter = event.key.toUpperCase();
      const previous = state.selected.at(-1);
      const next = state.grid.find((tile) => tile.letter === letter && !state.selected.includes(tile.id) && (previous === undefined || isAdjacent(previous, tile.id)));
      if (next) chooseTile(next.id);
      else {
        game.reportInvalid(`No adjacent ${letter} tile. Keep tracing from the last one.`);
        audio.error();
        paint();
      }
    }
  });
}
