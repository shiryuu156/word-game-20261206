// SPELL MARKET — the game state and its rules: buy, spell, sell, next day.
// Every action returns a small result object the renderer turns into feedback
// (a coin animation, a shake, a log line), so the rules never touch the DOM.
//
// The economy has teeth now: rent is due every morning (the game's clock),
// prices move with demand, one market event rolls each dawn, and contracts
// chain — finish one and a rare letter hits tomorrow's market, with a
// growing streak bonus.
import {
  CONTRACTS, EVENTS, HINT_COST, LETTER_VALUES, MARKET_SIZE, MAX_SALES_PER_DAY,
  MIN_WORD_LEN, RACK_SIZE, RARE_LETTERS, START_COINS, TOTAL_DAYS, rankTitle, rentFor, saleValue,
} from './config.js';
import { applyEvent, countVowels, drawLetter, drawTile, driftMarket, freshMarket, makeRng } from './market.js';
import { WORDS } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function newGame(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    screen: SCREEN_TITLE,
    coins: START_COINS,
    day: 1,
    market: freshMarket(rng),
    rack: [], // letters the player owns, e.g. ['E', 'A', 'T']
    word: [], // rack indexes currently spelled, in order
    log: [],
    soldToday: 0,
    wordsSold: 0,
    bestWord: null, // { word, value }
    bestSale: 0,
    contractsDone: 0,
    contractDoneToday: false,
    contractStreak: 0, // consecutive days the contract was filled
    maxStreak: 0,
    chainUnlock: false, // yesterday's contract fills -> a rare tile tomorrow
    demand: {}, // letter -> times bought lately (drives prices up)
    event: null, // this morning's market event { kind, name, text }
    rentPaid: 0,
    hintsUsed: 0,
    hint: null, // last hinted word, for the message line
    tossing: false, // toss mode: the next rack click throws that letter back
    totalEarned: 0,
    message: '',
    messageKind: '',
    lastSale: null, // { word, value, bonus } for the coin-burst animation
    muted: false,
  };
}

export function currentContract(state) {
  return CONTRACTS[state.day - 1];
}

// A contract pays its base bonus plus 6 coins per day of the current
// contract streak — chaining contracts is the reliable way to get rich.
export function effectiveBonus(state) {
  return currentContract(state).bonus + 6 * state.contractStreak;
}

export function spelledWord(state) {
  return state.word.map((i) => state.rack[i]).join('');
}

export function wordValue(state) {
  const word = spelledWord(state);
  return word.length >= MIN_WORD_LEN ? saleValue(word) : 0;
}

function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.length = 4;
}

function setMessage(state, text, kind) {
  state.message = text;
  state.messageKind = kind;
}

// A message from outside the rules (typing feedback in main.js).
export function notify(state, text, kind = 'info') {
  setMessage(state, text, kind);
}

// The best word (by sale value) the rack can spell right now, or null.
// Only sellable words count: the list holds four 2-letter words, but a
// sale needs 3+ letters, so suggesting one would strand the player (or the
// autopilot) on a word that can never sell. Shared by the hint button and
// the screenshot autopilot.
export function bestWordFor(rack) {
  const counts = {};
  for (const ch of rack) counts[ch] = (counts[ch] ?? 0) + 1;
  let best = null;
  let bestValue = 0;
  for (const word of WORDS) {
    if (word.length < MIN_WORD_LEN || word.length > rack.length) continue;
    const need = {};
    let ok = true;
    for (const ch of word) {
      need[ch] = (need[ch] ?? 0) + 1;
      if (need[ch] > (counts[ch] ?? 0)) { ok = false; break; }
    }
    if (!ok) continue;
    const value = saleValue(word);
    if (value > bestValue) { best = word; bestValue = value; }
  }
  return best;
}

// Buy a market tile into the rack. The slot is restocked at once with a fresh
// letter, so the market never runs dry — and the vowel cap keeps consonants
// on the shelves. Buying a letter raises its demand (its price next time).
export function buyLetter(state, index) {
  const tile = state.market[index];
  if (!tile) return { ok: false, reason: 'empty' };
  if (state.rack.length >= RACK_SIZE) {
    setMessage(state, 'Rack is full — sell a word first!', 'bad');
    return { ok: false, reason: 'rack-full' };
  }
  if (state.coins < tile.price) {
    setMessage(state, `Not enough coins for ${tile.letter} (${tile.price} 🪙)`, 'bad');
    return { ok: false, reason: 'broke' };
  }
  state.coins -= tile.price;
  state.rack.push(tile.letter);
  state.demand[tile.letter] = (state.demand[tile.letter] ?? 0) + 1;
  state.market[index] = null;
  state.market[index] = drawTile(state.rng, undefined, countVowels(state.market), state.demand);
  setMessage(state, `Bought ${tile.letter} for ${tile.price} 🪙`, 'good');
  return { ok: true, letter: tile.letter, price: tile.price };
}

// Add a rack letter to the word being spelled (each rack tile used once).
export function addToWord(state, rackIndex) {
  if (state.word.includes(rackIndex)) return { ok: false, reason: 'already-used' };
  if (state.word.length >= RACK_SIZE) return { ok: false, reason: 'word-full' };
  state.word.push(rackIndex);
  return { ok: true };
}

export function removeFromWord(state, pos) {
  state.word.splice(pos, 1);
  return { ok: true };
}

export function clearWord(state) {
  state.word = [];
}

// Stuck with letters that spell nothing? Toss one back for 1 coin.
// (Also the autopilot's escape hatch when a rack spells no word.)
export function tossLetter(state, rackIndex) {
  const letter = state.rack[rackIndex];
  if (letter === undefined) return { ok: false };
  state.rack.splice(rackIndex, 1);
  state.word = state.word.filter((i) => i !== rackIndex).map((i) => (i > rackIndex ? i - 1 : i));
  state.coins += 1;
  setMessage(state, `Tossed ${letter} back for 1 🪙`, 'info');
  return { ok: true, letter };
}

// A hint costs 5 coins and names the best word the rack can spell right now.
// It never spells for you — you still have to play the word yourself.
export function buyHint(state) {
  const word = bestWordFor(state.rack);
  if (!word) {
    setMessage(state, 'No word in this rack — toss a letter and buy fresh ones!', 'bad');
    return { ok: false, reason: 'no-word' };
  }
  if (state.coins < HINT_COST) {
    setMessage(state, `A hint costs ${HINT_COST} 🪙 — sell a word first!`, 'bad');
    return { ok: false, reason: 'broke' };
  }
  state.coins -= HINT_COST;
  state.hintsUsed += 1;
  state.hint = word;
  setMessage(state, `💡 Try ${word} — worth ${saleValue(word)} 🪙 (hint −${HINT_COST} 🪙)`, 'info');
  return { ok: true, word, value: saleValue(word) };
}

// Sell the spelled word. Pays its sale value plus the contract bonus when the
// sale completes the day's contract. The sold letters leave the rack.
// Completing a contract starts a chain: a rare letter hits tomorrow's market
// and the streak bonus grows by 6 coins a day.
// The market buys at most MAX_SALES_PER_DAY words a day — a 4th sale is
// refused, so grinding short words can never out-earn playing well.
export function sellWord(state) {
  if (state.soldToday >= MAX_SALES_PER_DAY) {
    setMessage(state, `The market only buys ${MAX_SALES_PER_DAY} words a day — save your best words for tomorrow!`, 'bad');
    return { ok: false, reason: 'sales-cap' };
  }
  const word = spelledWord(state);
  if (word.length < MIN_WORD_LEN) {
    setMessage(state, 'Words need at least 3 letters', 'bad');
    return { ok: false, reason: 'too-short', shake: true };
  }
  if (!WORDS.has(word)) {
    setMessage(state, `"${word}" is not a word here — try another one`, 'bad');
    return { ok: false, reason: 'not-a-word', shake: true };
  }
  const value = saleValue(word);
  const contract = currentContract(state);
  let bonus = 0;
  if (!state.contractDoneToday && contract.test({ word, value }, state)) {
    bonus = effectiveBonus(state);
    state.contractDoneToday = true;
    state.contractsDone += 1;
    state.contractStreak += 1;
    state.maxStreak = Math.max(state.maxStreak, state.contractStreak);
    state.chainUnlock = true;
  }
  state.coins += value + bonus;
  state.totalEarned += value + bonus;
  state.wordsSold += 1;
  state.soldToday += 1;
  if (value > state.bestSale) {
    state.bestSale = value;
    state.bestWord = word;
  }
  // Remove the sold letters from the rack (highest indexes first).
  const used = [...state.word].sort((a, b) => b - a);
  for (const i of used) state.rack.splice(i, 1);
  state.word = [];
  state.lastSale = { word, value, bonus };
  pushLog(state, `Sold ${word} for ${value} 🪙${bonus ? ` + ${bonus} contract bonus!` : ''}`);
  setMessage(
    state,
    bonus ? `Sold ${word} — ${value} 🪙 + ${bonus} 🪙 contract bonus!` : `Sold ${word} for ${value} 🪙`,
    'good',
  );
  return { ok: true, word, value, bonus };
}

// End the day: rent is due, prices drift, demand cools, a market event
// rolls, a chained contract drops a rare letter in — then a new contract.
// After day 8 the ledger closes and the results screen shows.
export function nextDay(state) {
  if (state.day >= TOTAL_DAYS) {
    state.screen = SCREEN_OVER;
    return { ok: true, over: true };
  }
  // A missed contract breaks the chain.
  if (!state.contractDoneToday) state.contractStreak = 0;
  state.day += 1;
  state.soldToday = 0;
  state.contractDoneToday = false;

  // Rent: due every morning, and it grows with the day. It takes what is
  // there — never more than the player has, and never a game over.
  const rent = rentFor(state.day);
  const paid = Math.min(state.coins, rent);
  state.coins -= paid;
  state.rentPaid += paid;
  pushLog(state, `🏠 Rent due: −${paid} 🪙${paid < rent ? ' (could not pay in full!)' : ''}`);

  // Demand cools overnight: every letter's heat drops by 1.
  for (const letter of Object.keys(state.demand)) {
    state.demand[letter] -= 1;
    if (state.demand[letter] <= 0) delete state.demand[letter];
  }

  state.market = driftMarket(state.market, state.rng, state.demand);
  // Fill any gaps so the market is always full at dawn.
  while (state.market.filter(Boolean).length < MARKET_SIZE) {
    const empty = state.market.findIndex((t) => t === null);
    if (empty === -1) break;
    state.market[empty] = drawTile(state.rng, undefined, countVowels(state.market), state.demand);
  }

  // One market event every morning.
  const roll = state.rng();
  const kind = roll < 0.35 ? 'crash' : roll < 0.65 ? 'boom' : 'rush';
  state.event = { kind, ...EVENTS[kind] };
  state.market = applyEvent(state.market, state.rng, kind, state.demand);
  pushLog(state, `${state.event.name} — ${state.event.text}`);

  // A chained contract drops a rare letter into the market at a discount.
  if (state.chainUnlock) {
    const slot = Math.floor(state.rng() * MARKET_SIZE);
    const letter = RARE_LETTERS[Math.floor(state.rng() * RARE_LETTERS.length)];
    state.market[slot] = drawLetter(state.rng, letter, 0.75, state.demand);
    pushLog(state, `🔗 Contract chain! A rare ${letter} hits the market`);
    state.chainUnlock = false;
  }

  setMessage(
    state,
    `Day ${state.day} — 🏠 rent −${paid} 🪙 · ${state.event.name}`,
    paid < rent ? 'bad' : 'info',
  );
  return { ok: true, over: false, rent: paid, event: kind };
}

export function finalTitle(state) {
  return rankTitle(state.coins);
}

// Letters the player can still buy or spell, for the keyboard handler.
export function rackLetters(state) {
  return state.rack;
}

export { LETTER_VALUES };
