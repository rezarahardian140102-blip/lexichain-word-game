import { ROUND_SECONDS } from './config.js';

const $ = (id) => document.getElementById(id);

export function createRenderer(state) {
  const titleScreen = $('screenTitle');
  const playScreen = $('screenPlay');
  const overScreen = $('screenOver');
  const tileButtons = state.grid.map((tile) => {
    const button = document.createElement('button');
    button.className = 'tile';
    button.type = 'button';
    button.dataset.tile = String(tile.id);
    button.setAttribute('aria-label', 'Letter tile');
    $('tiles').append(button);
    return button;
  });
  let lastFeedback = '';

  function draw(now = performance.now()) {
    titleScreen.hidden = state.screen !== 'title';
    playScreen.hidden = state.screen !== 'play';
    overScreen.hidden = state.screen !== 'over';
    if (state.screen === 'title') return;
    if (state.screen === 'over') {
      drawEnd();
      return;
    }
    drawPlay(now);
  }

  function drawPlay(now) {
    const chosen = new Map(state.selected.map((tileIndex, order) => [tileIndex, order + 1]));
    state.grid.forEach((tile, index) => {
      const button = tileButtons[index];
      button.className = `tile ${tile.color}${tile.gold ? ' gold' : ''}${chosen.has(index) ? ' selected' : ''}`;
      button.textContent = tile.letter;
      button.setAttribute('aria-label', `${tile.letter}${tile.gold ? ', gold, double letter' : ''}${chosen.has(index) ? `, selected ${chosen.get(index)}` : ''}`);
      button.replaceChildren(button.firstChild);
      if (chosen.has(index)) {
        const order = document.createElement('span');
        order.className = 'tile-order';
        order.textContent = String(chosen.get(index));
        button.append(order);
      }
    });
    const word = state.selected.map((index) => state.grid[index].letter).join('');
    const display = $('wordDisplay');
    display.replaceChildren();
    if (word) {
      for (const letter of word) {
        const chip = document.createElement('span');
        chip.className = 'word-chip';
        chip.textContent = letter;
        display.append(chip);
      }
    } else {
      display.textContent = 'Choose a tile to begin';
    }
    $('wordLength').textContent = `${word.length} / 8`;
    $('chainCount').textContent = `${String(state.found.length).padStart(2, '0')} WORDS`;
    $('chainLetter').textContent = state.lastLetter || '·';
    $('chainStart').textContent = state.lastLetter ? `START WITH ${state.lastLetter}` : 'ANY LETTER';
    $('multiplier').textContent = `×${Math.max(1, Math.min(5, state.chainCount))}`;
    $('chainProgress').style.width = `${Math.min(state.chainCount, 5) / 5 * 100}%`;
    $('levelLabel').textContent = String(state.level).padStart(2, '0');
    $('seedLabel').textContent = `SEED ${state.seed}`;
    $('timerText').textContent = formatTime(state.timeLeft);
    $('timerBar').style.width = `${Math.max(0, Math.min(100, state.timeLeft / ROUND_SECONDS * 100))}%`;
    $('scoreValue').textContent = state.score.toLocaleString('en-US');
    $('targetText').textContent = `${state.score.toLocaleString('en-US')} / ${state.target.toLocaleString('en-US')}`;
    $('targetBar').style.width = `${Math.min(100, state.score / state.target * 100)}%`;
    $('bestWord').textContent = state.bestWord ? state.bestWord.toUpperCase() : '—';
    $('feedback').textContent = state.feedback;
    $('feedback').className = `feedback ${state.feedbackKind}`;
    const compose = document.querySelector('.compose-card');
    if (state.feedbackKind === 'bad' && state.feedback !== lastFeedback) {
      compose.classList.remove('shake');
      void compose.offsetWidth;
      compose.classList.add('shake');
    }
    lastFeedback = state.feedback;
    const popup = $('scorePopup');
    popup.textContent = now < state.popupUntil ? state.popup : '';
    const levelNote = $('levelNote');
    levelNote.hidden = now >= state.levelNoteUntil;
    levelNote.textContent = state.levelNote;
    $('foundCount').textContent = String(state.found.length).padStart(2, '0');
    drawFound($('foundList'), state.found.slice(0, 20));
  }

  function drawEnd() {
    $('endScore').textContent = state.score.toLocaleString('en-US');
    $('endLevel').textContent = String(state.level).padStart(2, '0');
    $('endBest').textContent = state.bestWord ? state.bestWord.toUpperCase() : '—';
    $('endWords').textContent = String(state.found.length);
    drawFound($('endWordList'), state.found);
  }

  return { draw };
}

function drawFound(container, words) {
  container.replaceChildren();
  if (!words.length) {
    const empty = document.createElement('span');
    empty.className = 'empty-found';
    empty.textContent = 'Your first word will start the story.';
    container.append(empty);
    return;
  }
  words.forEach((entry, index) => {
    const chip = document.createElement('span');
    chip.className = `found-word${index === 0 ? ' newest' : ''}`;
    chip.append(document.createTextNode(entry.word.toUpperCase()));
    const points = document.createElement('b');
    points.textContent = `+${entry.points}`;
    chip.append(points);
    container.append(chip);
  });
}

function formatTime(seconds) {
  const whole = Math.ceil(seconds);
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}
