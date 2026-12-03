// SPELL MARKET — the numbers behind the market.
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
export const HINT_COST = 5;

// The market never floods with vowels: at most this many of the 10 tiles
// may be A E I O U, so a cheapest-first buyer always finds consonants too.
// (The old market was 43% vowels by weight — racks of pure vowels spelled
// nothing for days at a time.)
export const MAX_VOWELS = 4;
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

// Rent: due every morning from day 2 on. It grows with the day, so the
// player always has a bill to beat — the game's clock, without a timer.
export function rentFor(day) {
  return 4 + day;
}

// Demand pricing: every time a letter is bought, the market wants more for
// it; a letter nobody buys cools off overnight. Each purchase adds 8% to
// that letter's price (capped at +80%), and demand decays by 1 each dawn.
export const DEMAND_PER_BUY = 0.08;
export const DEMAND_MAX = 1.8;
export function demandFactor(demand) {
  return Math.min(DEMAND_MAX, 1 + DEMAND_PER_BUY * (demand ?? 0));
}

// One market event rolls every morning: a crash, a boom, or a rush of rare
// letters at a discount. The roll is seeded, so a scene always shows the
// same morning.
export const RARE_LETTERS = ['Q', 'Z', 'J', 'X', 'K'];
export const EVENTS = {
  crash: { name: '📉 MARKET CRASH', text: 'Prices tumbled overnight — everything is cheaper today!' },
  boom: { name: '📈 MARKET BOOM', text: 'Prices surged overnight — sell now, buy carefully!' },
  rush: { name: '💎 RARE-LETTER RUSH', text: 'Rare letters flood the market at a discount — grab a Q, Z, J or X!' },
};

// The market buys at most this many words a day. Three sales, no more:
// machine-gun short words can no longer out-earn clever long ones, each
// sale is a real decision, and a normal day can actually finish a contract.
export const MAX_SALES_PER_DAY = 3;

// Finished words pay a premium: 1.1x their letters' value x length. With
// only 3 sales a day, each sale has to carry the day — so payouts are
// raised a little (and contract bonuses too) to keep a good run near ~400
// coins. The multiplier applies to the gross sale while buy costs stay
// fixed, so it moves the net margin fast: x2 was tried first and put even
// the cheapest-first bot at a 662 median; x1.5 at 434. A 30-seed sweep
// (cheapest-first / casual / planning bots) put 1.1x at 232 / 168 / 590 —
// a good run clears 400, a dumb 3-a-day run does not.
export const SALE_MULTIPLIER = 1.1;

// A letter's shelf price: value x 2, bent by the day's drift (0.75 - 1.35)
// and by demand (how often it has been bought lately).
export function basePrice(letter) {
  return Math.max(2, LETTER_VALUES[letter] * 2);
}
export function priceFor(letter, drift, demand = 0) {
  return Math.max(2, Math.round(basePrice(letter) * drift * demandFactor(demand)));
}

// What a word sells for: the sum of its letters' values, times its length,
// times the finished-word premium. Long words and rare letters are where
// the money is.
export function saleValue(word) {
  let sum = 0;
  for (const ch of word) sum += LETTER_VALUES[ch] ?? 0;
  return Math.round(sum * word.length * SALE_MULTIPLIER);
}

// One contract per market day. Finish it before the day ends for the bonus.
// Bonuses are raised ~1.1x along with sale values (fix pass 2); the two value
// thresholds (40 / 80) are NOT raised — with higher payouts they now sit
// inside a normal day's reach, so contracts fire at a casual pace instead
// of only for grinders.
export const CONTRACTS = [
  { text: 'Sell any 3-letter word', bonus: 10, test: (sale) => sale.word.length >= 3 },
  { text: 'Sell a word with a 4-point letter (F, H, V, W or Y)', bonus: 15, test: (sale) => [...sale.word].some((c) => LETTER_VALUES[c] === 4) },
  { text: 'Sell a 5-letter word or longer', bonus: 30, test: (sale) => sale.word.length >= 5 },
  { text: 'Sell one word worth 40 coins or more', bonus: 35, test: (sale) => sale.value >= 40 },
  { text: 'Sell a word with Q, Z, J or X', bonus: 40, test: (sale) => /[QZJX]/.test(sale.word) },
  // The test counts this sale too: soldToday is still the old count when the
  // sale is judged, so a 2-sale day completes it on its 2nd sale. (Before,
  // it needed a 3rd sale — unreachable at a normal 2-sale pace.)
  { text: 'Sell two words in a single day', bonus: 35, test: (sale, state) => state.soldToday + 1 >= 2 },
  { text: 'Sell a 6-letter word or longer', bonus: 45, test: (sale) => sale.word.length >= 6 },
  { text: 'Sell one word worth 80 coins or more', bonus: 55, test: (sale) => sale.value >= 80 },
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
