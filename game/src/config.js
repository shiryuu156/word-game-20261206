// LETTER LEDGER — the numbers behind the market.
// Every letter has a point value (how much it is worth inside a word) and a
// base price (what the market charges for it). Rare letters cost more and pay
// more: that gap is the whole game — buy low, sell high.
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// How often each letter shows up for sale (weighted by real English frequency).
export const LETTER_WEIGHTS = {
  E: 12, A: 9, I: 9, O: 8, N: 7, R: 7, T: 7, L: 5, S: 5, U: 5, D: 4, G: 3,
  B: 2, C: 2, M: 2, P: 2, F: 2, H: 2, W: 2, Y: 2, V: 1, K: 1, J: 1, X: 1, Q: 1, Z: 1,
};

export const START_COINS = 60;
export const TOTAL_DAYS = 8;
export const RACK_SIZE = 7;
export const MARKET_SIZE = 10;
export const MIN_WORD_LEN = 3;

// A letter's shelf price: value x 2, bent by the day's drift (0.75 - 1.35).
export function basePrice(letter) {
  return Math.max(2, LETTER_VALUES[letter] * 2);
}
export function priceFor(letter, drift) {
  return Math.max(2, Math.round(basePrice(letter) * drift));
}

// What a word sells for: the sum of its letters' values, times its length.
// Long words and rare letters are where the money is.
export function saleValue(word) {
  let sum = 0;
  for (const ch of word) sum += LETTER_VALUES[ch] ?? 0;
  return sum * word.length;
}

// One contract per market day. Finish it before the day ends for the bonus.
export const CONTRACTS = [
  { text: 'Sell any 3-letter word', bonus: 10, test: (sale) => sale.word.length >= 3 },
  { text: 'Sell a word with a 4-point letter (F, H, V, W or Y)', bonus: 15, test: (sale) => [...sale.word].some((c) => LETTER_VALUES[c] === 4) },
  { text: 'Sell a 5-letter word or longer', bonus: 25, test: (sale) => sale.word.length >= 5 },
  { text: 'Sell one word worth 40 coins or more', bonus: 30, test: (sale) => sale.value >= 40 },
  { text: 'Sell a word with Q, Z, J or X', bonus: 35, test: (sale) => /[QZJX]/.test(sale.word) },
  { text: 'Sell two words in a single day', bonus: 30, test: (sale, state) => state.soldToday >= 2 },
  { text: 'Sell a 6-letter word or longer', bonus: 40, test: (sale) => sale.word.length >= 6 },
  { text: 'Sell one word worth 80 coins or more', bonus: 50, test: (sale) => sale.value >= 80 },
];

// The title the ledger gives you at the end of day 8.
export function rankTitle(coins) {
  if (coins >= 400) return 'Word Tycoon';
  if (coins >= 300) return 'Letter Merchant';
  if (coins >= 200) return 'Market Sharp';
  if (coins >= 120) return 'Word Peddler';
  if (coins >= 60) return 'Broke Poet';
  return 'Penny Pincher';
}
