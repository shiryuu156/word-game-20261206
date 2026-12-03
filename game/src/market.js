// LETTER LEDGER — the market itself: which letters are for sale, at what price,
// and how prices drift from day to day. Deterministic under a seed, so a
// screenshot scene always shows the same market.
import { LETTER_WEIGHTS, MARKET_SIZE, basePrice, priceFor } from './config.js';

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

function weightedLetter(rng) {
  const entries = Object.entries(LETTER_WEIGHTS);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [letter, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return letter;
  }
  return 'E';
}

// One market tile: a letter, its price today, yesterday's price (for the
// trend arrow) and whether it is a bargain (priced under its base price).
export function drawTile(rng, yesterdayPrice) {
  const letter = weightedLetter(rng);
  const drift = 0.75 + rng() * 0.6;
  const price = priceFor(letter, drift);
  return { letter, price, drift, prev: yesterdayPrice ?? price, bargain: price < basePrice(letter) };
}

export function freshMarket(rng) {
  const tiles = [];
  for (let i = 0; i < MARKET_SIZE; i += 1) tiles.push(drawTile(rng));
  return tiles;
}

// Overnight: every unsold tile's price walks up or down, and empty slots are
// restocked with fresh letters. Returns the new market.
export function driftMarket(market, rng) {
  return market.map((tile) => {
    if (tile === null) return drawTile(rng);
    const walk = 0.8 + rng() * 0.5;
    const price = Math.max(2, Math.round(tile.price * walk));
    return { ...tile, price, prev: tile.price, bargain: price < basePrice(tile.letter) };
  });
}
