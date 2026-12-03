// LETTER LEDGER — the game state and its rules: buy, spell, sell, next day.
// Every action returns a small result object the renderer turns into feedback
// (a coin animation, a shake, a log line), so the rules never touch the DOM.
import {
  CONTRACTS, LETTER_VALUES, MARKET_SIZE, MIN_WORD_LEN, RACK_SIZE,
  START_COINS, TOTAL_DAYS, rankTitle, saleValue,
} from './config.js';
import { driftMarket, drawTile, freshMarket, makeRng } from './market.js';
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

// Buy a market tile into the rack. The slot is restocked at once with a fresh
// letter, so the market never runs dry.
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
  state.market[index] = drawTile(state.rng);
  setMessage(state, `Bought ${tile.letter} for ${tile.price} 🪙`, 'good');
  return { ok: true, letter: tile.letter, price: tile.price };
}

// Add a rack letter to the word being spelled (each rack tile used once).
export function addToWord(state, rackIndex) {
  if (state.word.includes(rackIndex)) return { ok: false };
  if (state.word.length >= RACK_SIZE) return { ok: false };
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

// Sell the spelled word. Pays its sale value plus the contract bonus when the
// sale completes the day's contract. The sold letters leave the rack.
export function sellWord(state) {
  const word = spelledWord(state);
  if (word.length < MIN_WORD_LEN) {
    setMessage(state, 'Words need at least 3 letters', 'bad');
    return { ok: false, reason: 'too-short', shake: true };
  }
  if (!WORDS.has(word)) {
    setMessage(state, `"${word}" is not in the ledger — try another word`, 'bad');
    return { ok: false, reason: 'not-a-word', shake: true };
  }
  const value = saleValue(word);
  const contract = currentContract(state);
  let bonus = 0;
  if (!state.contractDoneToday && contract.test({ word, value }, state)) {
    bonus = contract.bonus;
    state.contractDoneToday = true;
    state.contractsDone += 1;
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

// End the day: prices drift, the market restocks, a new contract arrives.
// After day 8 the ledger closes and the results screen shows.
export function nextDay(state) {
  if (state.day >= TOTAL_DAYS) {
    state.screen = SCREEN_OVER;
    return { ok: true, over: true };
  }
  state.day += 1;
  state.soldToday = 0;
  state.contractDoneToday = false;
  state.market = driftMarket(state.market, state.rng);
  // Fill any gaps so the market is always full at dawn.
  while (state.market.filter(Boolean).length < MARKET_SIZE) {
    const empty = state.market.findIndex((t) => t === null);
    if (empty === -1) break;
    state.market[empty] = drawTile(state.rng);
  }
  setMessage(state, `Day ${state.day} — prices shifted overnight`, 'info');
  pushLog(state, `Day ${state.day} begins — fresh prices, fresh contract`);
  return { ok: true, over: false };
}

export function finalTitle(state) {
  return rankTitle(state.coins);
}

// Letters the player can still buy or spell, for the keyboard handler.
export function rackLetters(state) {
  return state.rack;
}

export { LETTER_VALUES };
