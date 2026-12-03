// SPELL MARKET — the market itself: which letters are for sale, at what price,
// and how prices drift from day to day. Deterministic under a seed, so a
// screenshot scene always shows the same market.
//
// Two rules keep the market playable and unlike every "buy the cheapest
// vowel" clone:
//   * VOWEL CAP — at most MAX_VOWELS of the 10 tiles may be vowels, so the
//     market never empties of consonants and a rack can always spell.
//   * DEMAND — a letter's price rises 8% per purchase (capped at +80%) and
//     cools off overnight, so chasing the same cheap letter gets expensive.
import { LETTER_WEIGHTS, MARKET_SIZE, MAX_VOWELS, VOWELS, basePrice, demandFactor, priceFor } from './config.js';

// mulberry32: a tiny seeded random generator (no Math.random in game logic,
// so ?shot= scenes and replays are reproducible).
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONSONANT_WEIGHTS = Object.entries(LETTER_WEIGHTS).filter(([l]) => !VOWELS.has(l));
const VOWEL_WEIGHTS = Object.entries(LETTER_WEIGHTS).filter(([l]) => VOWELS.has(l));

function weightedFrom(rng, entries) {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [letter, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return letter;
  }
  return entries[entries.length - 1][0];
}

// Draw one letter, honouring the vowel cap: once the market already holds
// MAX_VOWELS vowels, only consonants may appear.
function weightedLetter(rng, vowelCount) {
  if (vowelCount >= MAX_VOWELS) return weightedFrom(rng, CONSONANT_WEIGHTS);
  return weightedFrom(rng, Object.entries(LETTER_WEIGHTS));
}

export function countVowels(market) {
  return market.reduce((n, t) => n + (t && VOWELS.has(t.letter) ? 1 : 0), 0);
}

// One market tile: a letter, its price today, yesterday's price (for the
// trend arrow) and whether it is a bargain (priced under its base price).
// `demand` is the market's demand map (letter -> times bought lately).
export function drawTile(rng, yesterdayPrice, vowelCount = 0, demand = {}) {
  const letter = weightedLetter(rng, vowelCount);
  const drift = 0.75 + rng() * 0.6;
  const price = priceFor(letter, drift, demand[letter] ?? 0);
  const hot = demandFactor(demand[letter] ?? 0) >= 1.24;
  return { letter, price, drift, prev: yesterdayPrice ?? price, bargain: price < basePrice(letter), hot };
}

// Draw one specific letter (rare-letter rush, contract-chain unlock): same
// pricing rules, with an optional discount multiplier.
export function drawLetter(rng, letter, discount = 1, demand = {}) {
  const drift = 0.75 + rng() * 0.6;
  const price = Math.max(2, Math.round(basePrice(letter) * drift * demandFactor(demand[letter] ?? 0) * discount));
  return { letter, price, drift, prev: price, bargain: price < basePrice(letter), hot: false };
}

export function freshMarket(rng, demand = {}) {
  const tiles = [];
  for (let i = 0; i < MARKET_SIZE; i += 1) tiles.push(drawTile(rng, undefined, countVowels(tiles), demand));
  return tiles;
}

// Overnight: every unsold tile's price walks up or down, and empty slots are
// restocked with fresh letters. Returns the new market.
export function driftMarket(market, rng, demand = {}) {
  const out = market.map((tile) => {
    if (tile === null) return null; // restocked below, with the vowel cap
    const walk = 0.8 + rng() * 0.5;
    const price = Math.max(2, Math.round(tile.price * walk));
    return { ...tile, price, prev: tile.price, bargain: price < basePrice(tile.letter), hot: demandFactor(demand[tile.letter] ?? 0) >= 1.24 };
  });
  for (let i = 0; i < out.length; i += 1) {
    if (out[i] === null) out[i] = drawTile(rng, undefined, countVowels(out), demand);
  }
  return out;
}

// Apply a morning event to a market: crash (x0.6) or boom (x1.5) reprice
// every tile; rush swaps 3 slots for discounted rare letters.
export function applyEvent(market, rng, kind, demand = {}) {
  if (kind === 'crash' || kind === 'boom') {
    const factor = kind === 'crash' ? 0.6 : 1.5;
    return market.map((tile) => {
      if (!tile) return tile;
      const price = Math.max(2, Math.round(tile.price * factor));
      return { ...tile, price, prev: tile.price, bargain: price < basePrice(tile.letter) };
    });
  }
  if (kind === 'rush') {
    const out = [...market];
    const rare = ['Q', 'Z', 'J', 'X', 'K'];
    const slots = new Set();
    while (slots.size < 3 && slots.size < out.length) slots.add(Math.floor(rng() * out.length));
    for (const i of slots) {
      const letter = rare[Math.floor(rng() * rare.length)];
      out[i] = drawLetter(rng, letter, 0.7, demand);
    }
    return out;
  }
  return market;
}
