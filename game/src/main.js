// SPELL MARKET — boot and input: keyboard + mouse, screens, and the loop
// that keeps the DOM in step with the state. `?shot=start|play|sale|end`
// stages a fixed scene for screenshots (see shots.js); plain play is the
// default, with a fresh random market each visit.
import { newGame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, addToWord, buyHint, buyLetter, clearWord, nextDay, notify, removeFromWord, sellWord, tossLetter } from './state.js';
import { coinBurst, mount, shakeWordBar, showHelp, update } from './render.js';
import { playSound } from './sound.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? (Date.now() % 2147483647)) || 1;
const shot = params.get('shot');

let state = newGame(seed);

const handlers = {
  start() {
    state.screen = SCREEN_PLAY;
    playSound('day', state.muted);
    update(state, handlers);
  },
  again() {
    state = newGame((Date.now() % 2147483647) || 1);
    state.screen = SCREEN_PLAY;
    update(state, handlers);
  },
  help() { showHelp(true); },
  helpClose() { showHelp(false); },
  toggleSound() {
    state.muted = !state.muted;
    update(state, handlers);
  },
  buy(index) {
    const res = buyLetter(state, index);
    playSound(res.ok ? 'buy' : 'bad', state.muted);
    update(state, handlers);
  },
  addToWord(index) {
    const res = addToWord(state, index);
    if (res.ok) playSound('type', state.muted);
    else if (res.reason === 'already-used') {
      notify(state, 'That tile is already in your word', 'bad');
      playSound('bad', state.muted);
    }
    update(state, handlers);
  },
  removeFromWord(pos) {
    removeFromWord(state, pos);
    update(state, handlers);
  },
  clear() {
    clearWord(state);
    update(state, handlers);
  },
  armToss() {
    state.tossing = !state.tossing;
    update(state, handlers);
  },
  toss(index) {
    const res = tossLetter(state, index);
    state.tossing = false;
    playSound(res.ok ? 'toss' : 'bad', state.muted);
    update(state, handlers);
  },
  hint() {
    const res = buyHint(state);
    playSound(res.ok ? 'hint' : 'bad', state.muted);
    if (!res.ok) shakeWordBar();
    update(state, handlers);
  },
  sell() {
    const res = sellWord(state);
    if (res.ok) {
      playSound('sell', state.muted);
      if (res.bonus) window.setTimeout(() => playSound('bonus', state.muted), 180);
      coinBurst(`+${res.value + res.bonus} 🪙`);
    } else {
      playSound('bad', state.muted);
      if (res.shake) shakeWordBar();
    }
    update(state, handlers);
  },
  nextDay() {
    const res = nextDay(state);
    if (res.over) playSound('win', state.muted);
    else {
      playSound('rent', state.muted);
      window.setTimeout(() => playSound('event', state.muted), 220);
    }
    update(state, handlers);
  },
};

mount(state, handlers);

// A staged screenshot scene plays the real rules forward from a fresh game,
// so every frame is a moment the game can really reach.
if (shot) {
  stageShot(shot, state);
  update(state, handlers);
}

// ---- keyboard ----
window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  if (state.screen === SCREEN_TITLE) {
    if (key === 'Enter' || key === ' ') { event.preventDefault(); handlers.start(); }
    return;
  }
  if (state.screen === SCREEN_OVER) {
    if (key === 'Enter' || key === ' ') { event.preventDefault(); handlers.again(); }
    return;
  }
  if (key === '?') { showHelp(document.getElementById('overlay-help').classList.contains('hidden')); return; }
  if (key === 'Escape') {
    if (state.tossing) { state.tossing = false; update(state, handlers); return; }
    const help = document.getElementById('overlay-help');
    if (!help.classList.contains('hidden')) { showHelp(false); return; }
    handlers.clear();
    return;
  }
  if (key === 'Enter') { event.preventDefault(); handlers.sell(); return; }
  if (key === 'Backspace') { event.preventDefault(); clearWord(state); update(state, handlers); return; }
  if (/^[a-zA-Z]$/.test(key)) {
    // Every letter key spells: no letter is a shortcut (H, N, M and T are
    // all letters), so Hint lives on its button only.
    const letter = key.toUpperCase();
    // Type the first rack tile of that letter not already in the word.
    const index = state.rack.findIndex((l, i) => l === letter && !state.word.includes(i));
    if (index !== -1) handlers.addToWord(index);
    else {
      // A letter that is not in the rack (or already used up) gets feedback
      // instead of silence: a shake and a message naming the letter.
      notify(state, state.rack.includes(letter) ? `No more ${letter} in your rack` : `No ${letter} in your rack — buy one first!`, 'bad');
      playSound('bad', state.muted);
      shakeWordBar();
      update(state, handlers);
    }
  }
});
