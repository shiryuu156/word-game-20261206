// SPELL MARKET — the screenshot scenes behind ?shot=start|play|sale|end.
// Each scene plays the real rules forward from a fresh game with a fixed
// seed, steered by a small autopilot (buy the cheapest letters, sell the
// best word the rack can spell, move on when the rack is stuck), so every
// frame is a moment a real game can reach, and the same seed always gives
// the same frame.
import { saleValue } from './config.js';
import { bestWordFor, buyLetter, nextDay, sellWord, tossLetter } from './state.js';
import { coinBurst } from './render.js';

// Rack indexes spelling `word`, in order, using each rack tile once.
function indexesFor(rack, word) {
  const used = new Set();
  const out = [];
  for (const ch of word) {
    const i = rack.findIndex((l, k) => l === ch && !used.has(k));
    if (i === -1) return null;
    used.add(i);
    out.push(i);
  }
  return out;
}

// One autopilot turn: sell the best word, else buy the cheapest letter the
// player can afford, else toss a letter that spells nothing, else end the day.
function autopilotStep(state) {
  const word = bestWordFor(state.rack);
  if (word) {
    state.word = indexesFor(state.rack, word);
    sellWord(state);
    return true;
  }
  let cheapest = -1;
  for (let i = 0; i < state.market.length; i += 1) {
    const tile = state.market[i];
    if (!tile || tile.price > state.coins) continue;
    if (cheapest === -1 || tile.price < state.market[cheapest].price) cheapest = i;
  }
  if (cheapest !== -1 && state.rack.length < 7) {
    buyLetter(state, cheapest);
    return true;
  }
  if (state.rack.length > 0) {
    // Nothing spells: toss the rarest letter (least useful in short words).
    const values = { Q: 10, Z: 10, J: 8, X: 8, K: 5, V: 4, F: 4 };
    let worst = 0;
    for (let i = 1; i < state.rack.length; i += 1) {
      if ((values[state.rack[i]] ?? 1) > (values[state.rack[worst]] ?? 1)) worst = i;
    }
    tossLetter(state, worst);
    return true;
  }
  return false; // nothing to do: broke, rack empty, market unaffordable
}

// One market day: buy and sell until 2 words are sold (or 40 steps pass),
// then end the day.
function playDay(state) {
  let sales = 0;
  for (let step = 0; step < 40 && state.screen === 'play'; step += 1) {
    const before = state.wordsSold;
    if (!autopilotStep(state)) break;
    if (state.wordsSold > before) sales += 1;
    if (sales >= 2) break;
  }
  if (state.screen === 'play') nextDay(state);
}

// Play forward until the game reaches `targetDay` (or ends).
function playToDay(state, targetDay) {
  state.screen = 'play';
  while (state.day < targetDay && state.screen === 'play') playDay(state);
}

/**
 * Set `state` to the named scene (start, play, sale or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    playToDay(state, 3);
    // Leave a good word half-spelled on the board: buy letters WITHOUT
    // selling until the best spellable word is 4+ letters, then spell its
    // first 4 letters. (The autopilot would sell every 3-letter word the
    // moment it appears, so it can never stage a half-spelled word.)
    let word = bestWordFor(state.rack);
    for (let step = 0; step < 40 && (!word || word.length < 4); step += 1) {
      if (state.rack.length >= 7) {
        const values = { Q: 10, Z: 10, J: 8, X: 8, K: 5, V: 4, F: 4 };
        let worst = 0;
        for (let i = 1; i < state.rack.length; i += 1) {
          if ((values[state.rack[i]] ?? 1) > (values[state.rack[worst]] ?? 1)) worst = i;
        }
        tossLetter(state, worst);
        continue;
      }
      let cheapest = -1;
      for (let i = 0; i < state.market.length; i += 1) {
        const tile = state.market[i];
        if (!tile || tile.price > state.coins) continue;
        if (cheapest === -1 || tile.price < state.market[cheapest].price) cheapest = i;
      }
      if (cheapest === -1) break;
      buyLetter(state, cheapest);
      word = bestWordFor(state.rack);
    }
    if (word && word.length >= 4) state.word = indexesFor(state.rack, word).slice(0, 4);
    state.message = 'Spell it out — a long word pays 1.1× value × length!';
    state.messageKind = 'info';
    return;
  }
  if (name === 'sale') {
    playToDay(state, 5);
    // Buy letters (without selling) until a word worth 30+ is spellable,
    // then sell it and show the payoff.
    let word = bestWordFor(state.rack);
    for (let step = 0; step < 40 && (!word || saleValue(word) < 30); step += 1) {
      let cheapest = -1;
      for (let i = 0; i < state.market.length; i += 1) {
        const tile = state.market[i];
        if (!tile || tile.price > state.coins) continue;
        if (cheapest === -1 || tile.price < state.market[cheapest].price) cheapest = i;
      }
      if (cheapest === -1 || state.rack.length >= 7) break;
      buyLetter(state, cheapest);
      word = bestWordFor(state.rack);
    }
    if (word) {
      state.word = indexesFor(state.rack, word);
      const res = sellWord(state);
      if (res.ok) {
        coinBurst(`+${res.value + res.bonus} 🪙`);
        // Fire it again just before a screenshot is usually taken, so the
        // burst is mid-flight in the frame rather than already faded.
        window.setTimeout(() => coinBurst(`+${res.value + res.bonus} 🪙`), 700);
      }
    }
    return;
  }
  if (name === 'end') {
    playToDay(state, 8);
    // Spend day 8 too, then close the ledger.
    playDay(state);
    return;
  }
  // start: the title screen over a fresh day-1 market.
  state.screen = 'title';
}
