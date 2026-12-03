// Playtest + screenshots for Letter Ledger. Runs the game's own server,
// opens each ?shot= scene in headless Chromium, checks for console/page
// errors, plays a real round of the game (clicks + keys), and writes the
// screenshots the entry ships.
import { chromium } from 'playwright-core';
import { readFileSync, statSync } from 'node:fs';

const REPO = '/home/hatch/workspace/makefun/word-game-20261206';
const BASE = 'http://localhost:8080';
const EXE = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const shots = JSON.parse(readFileSync(`${REPO}/shots.json`, 'utf8'));
const errors = [];

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

// 1. Staged screenshots.
for (const shot of shots) {
  await page.goto(`${BASE}/${shot.query}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${REPO}/screenshots/${shot.name}`, type: 'jpeg', quality: 82 });
  const size = statSync(`${REPO}/screenshots/${shot.name}`).size;
  console.log(`shot ${shot.name}: ${size} bytes${size > 262144 ? ' OVER 256KiB!' : ''}`);
}

// 2. Interactive playtest on the real game (no ?shot=, fresh random market).
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const click = async (x, y) => { await page.mouse.click(x, y); await page.waitForTimeout(120); };
await click(640, 640); // START button on the title screen
await page.waitForTimeout(300);
// Buy the first 5 market tiles we can afford.
const tiles = page.locator('.tile[data-i]');
for (let i = 0; i < 5; i += 1) { await tiles.nth(i).click(); await page.waitForTimeout(120); }
await page.waitForTimeout(200);
// Spell with the keyboard: read the rack's real letters, find a word the
// rack can actually spell (from the game's own word list), type it, sell it.
import { WORDS } from './game/src/words.js';
const rackLetters = await page.evaluate(() => [...document.querySelectorAll('#rack .slot[data-i]')].map((el) => el.querySelector('.slot-letter')?.textContent ?? '').join(''));
console.log('rack letters:', JSON.stringify(rackLetters));
const counts = {};
for (const ch of rackLetters) counts[ch] = (counts[ch] ?? 0) + 1;
const formable = [...WORDS].find((w) => {
  if (w.length < 3 || w.length > rackLetters.length) return false;
  const need = {};
  for (const ch of w) { need[ch] = (need[ch] ?? 0) + 1; if (need[ch] > (counts[ch] ?? 0)) return false; }
  return true;
});
console.log('word to sell:', formable);
await page.keyboard.type((formable ?? 'eat').toLowerCase());
await page.waitForTimeout(200);
const wordBar = await page.evaluate(() => document.getElementById('word-chips')?.textContent ?? 'missing');
console.log('word bar after typing:', JSON.stringify(wordBar));
await page.keyboard.press('Enter'); // sell
await page.waitForTimeout(300);
const coins = await page.evaluate(() => document.getElementById('stat-coins')?.textContent);
const msg = await page.evaluate(() => document.getElementById('message')?.textContent);
console.log('after sell: coins =', coins, '| message =', JSON.stringify(msg));
// End the day and confirm the day counter moves.
await page.locator('#btn-next').click();
await page.waitForTimeout(300);
const day = await page.evaluate(() => document.getElementById('stat-day')?.textContent);
console.log('after N: day =', day);
await page.screenshot({ path: '/tmp/letter-ledger-playtest.jpg', type: 'jpeg', quality: 82 });
console.log('errors:', errors.length === 0 ? 'none' : errors.join('\n'));
await browser.close();
if (errors.length > 0) process.exitCode = 1;
