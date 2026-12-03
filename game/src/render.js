// LETTER LEDGER — everything the player sees: the market, the rack, the word
// bar, the contract, the log, and the title / help / results screens.
// The game logic never touches the DOM; this file turns state into HTML.
import { LETTER_VALUES, MIN_WORD_LEN, RACK_SIZE, TOTAL_DAYS, saleValue } from './config.js';
import { currentContract, finalTitle, spelledWord } from './state.js';
import { WORDS } from './words.js';

const $ = (id) => document.getElementById(id);

function coin(n) {
  return `${n} 🪙`;
}

function trend(tile) {
  if (tile.price > tile.prev) return '<span class="trend up" title="price rose overnight">▲</span>';
  if (tile.price < tile.prev) return '<span class="trend down" title="price fell overnight">▼</span>';
  return '<span class="trend flat" title="price unchanged">•</span>';
}

// Build the static skeleton once; update() refreshes every dynamic bit.
export function mount(state, handlers) {
  $('app').innerHTML = `
  <header class="topbar">
    <div class="brand">
      <div class="logo">LETTER LEDGER</div>
      <div class="tagline">buy letters low · sell words high</div>
    </div>
    <div class="stats">
      <div class="stat"><span class="stat-label">Day</span><span class="stat-value" id="stat-day">1 / ${TOTAL_DAYS}</span></div>
      <div class="stat coins"><span class="stat-label">Coins</span><span class="stat-value" id="stat-coins">60 🪙</span></div>
      <div class="stat"><span class="stat-label">Words sold</span><span class="stat-value" id="stat-sold">0</span></div>
      <div class="stat"><span class="stat-label">Best word</span><span class="stat-value" id="stat-best">—</span></div>
    </div>
  </header>

  <div class="contract" id="contract"></div>

  <main>
    <section class="panel market-panel">
      <div class="panel-head">
        <h2>🏪 The Market <span class="hint">click a tile to buy it</span></h2>
        <span class="panel-note">prices shift every morning</span>
      </div>
      <div class="market" id="market"></div>
      <p class="market-foot">Green tiles are <b>BARGAINS</b> — priced under their usual value. Rare letters (Q Z J X) cost more but sell for far more.</p>
    </section>

    <section class="panel rack-panel">
      <div class="panel-head">
        <h2>🎒 Your Rack <span class="hint">click letters to spell</span></h2>
        <span class="panel-note" id="rack-count">0 / ${RACK_SIZE}</span>
        <button class="btn small" id="btn-toss" title="Toss a rack letter for 1 coin">🗑 Toss</button>
      </div>
      <div class="rack" id="rack"></div>
      <div class="wordbar" id="wordbar">
        <div class="word-label">Your word</div>
        <div class="word-chips" id="word-chips"></div>
        <div class="word-value" id="word-value"></div>
        <button class="btn sell" id="btn-sell">SELL ⏎</button>
        <button class="btn ghost" id="btn-clear">Clear ⌫</button>
      </div>
      <div class="message" id="message" role="status"></div>
    </section>

    <section class="panel log-panel">
      <div class="panel-head"><h2>📒 Ledger</h2></div>
      <ul class="log" id="log"></ul>
    </section>
  </main>

  <footer class="controls">
    <span><b>Click</b> market tiles to buy · <b>click</b> rack letters or <b>type</b> to spell · <b>Enter</b> sells · <b>Backspace</b> clears · <b>?</b> help</span>
    <span class="foot-btns">
      <button class="btn" id="btn-help">How to play (?)</button>
      <button class="btn" id="btn-sound">🔊 Sound</button>
      <button class="btn primary" id="btn-next">End day →</button>
    </span>
  </footer>

  <div class="overlay" id="overlay-title">
    <div class="sheet">
      <div class="sheet-kicker">A WORD GAME WITH A MARKET IN IT</div>
      <h1>LETTER<br>LEDGER</h1>
      <p class="sheet-tag">Buy letters low. Spell words. Sell them high.<br>Eight market days to finish rich.</p>
      <ol class="rules">
        <li><b>🪙 BUY</b> — Click a market tile to buy its letter. Common letters are cheap; rare ones (Q, Z, J, X) cost more — and sell for far more.</li>
        <li><b>🔤 SPELL</b> — Click your rack letters, or just type. Each letter can be used once per word.</li>
        <li><b>💰 SELL</b> — Press Enter. A word pays its letters' value × its length, so long words and rare letters are where the money is.</li>
        <li><b>📜 CONTRACT</b> — Every day brings one contract (sell a 5-letter word, use a Q…). Fill it for a bonus before the day ends.</li>
        <li><b>📈 THE MARKET MOVES</b> — Prices drift overnight. A bargain today may be dear tomorrow — buy low, sell high.</li>
        <li><b>🗑 STUCK?</b> — Toss a rack letter back for 1 🪙 (click Toss, then the letter) when nothing spells.</li>
      </ol>
      <button class="btn big primary" id="btn-start">Open the market →</button>
      <p class="sheet-foot">8 days · your rack holds 7 letters · words need 3+ letters · no timer, play at your own pace</p>
    </div>
  </div>

  <div class="overlay hidden" id="overlay-over">
    <div class="sheet">
      <div class="sheet-kicker">THE LEDGER CLOSES AFTER DAY ${TOTAL_DAYS}</div>
      <h1 id="over-title">Word Tycoon</h1>
      <p class="sheet-tag" id="over-coins">You finish with 0 🪙</p>
      <div class="results" id="over-stats"></div>
      <button class="btn big primary" id="btn-again">Play again ↻</button>
      <p class="sheet-foot">Tip: long words pay value × length — a 6-letter word with a Z in it can double your coins in one sale.</p>
    </div>
  </div>

  <div class="overlay hidden" id="overlay-help">
    <div class="sheet">
      <div class="sheet-kicker">HOW TO PLAY</div>
      <h1 class="small">Letter Ledger</h1>
      <ol class="rules">
        <li><b>🪙 BUY</b> — Click a market tile to buy its letter into your rack (7 slots).</li>
        <li><b>🔤 SPELL</b> — Click rack letters or type them. Backspace removes the last letter.</li>
        <li><b>💰 SELL</b> — Enter sells the word for its letters' value × its length. Sold letters leave your rack.</li>
        <li><b>📜 CONTRACT</b> — One per day, shown in gold at the top. Complete it for a bonus.</li>
        <li><b>📈 PRICES DRIFT</b> — Click “End day” to move on: prices shift, the market restocks, a new contract arrives. After day ${TOTAL_DAYS} the ledger closes.</li>
        <li><b>🗑 STUCK?</b> — Click Toss, then a rack letter, to throw it back for 1 🪙.</li>
      </ol>
      <p class="sheet-foot">Keys: type letters to spell · Enter sell · Backspace undo · ? help</p>
      <button class="btn big primary" id="btn-help-close">Back to the market →</button>
    </div>
  </div>`;

  $('btn-start').addEventListener('click', handlers.start);
  $('btn-again').addEventListener('click', handlers.again);
  $('btn-help').addEventListener('click', handlers.help);
  $('btn-help-close').addEventListener('click', handlers.helpClose);
  $('btn-sound').addEventListener('click', handlers.toggleSound);
  $('btn-next').addEventListener('click', handlers.nextDay);
  $('btn-sell').addEventListener('click', handlers.sell);
  $('btn-clear').addEventListener('click', handlers.clear);
  $('btn-toss').addEventListener('click', handlers.armToss);
  update(state, handlers);
}

export function update(state, handlers) {
  $('stat-day').textContent = `${state.day} / ${TOTAL_DAYS}`;
  $('stat-coins').textContent = coin(state.coins);
  $('stat-sold').textContent = String(state.wordsSold);
  $('stat-best').textContent = state.bestWord ? `${state.bestWord} (+${state.bestSale})` : '—';
  $('btn-sound').textContent = state.muted ? '🔇 Muted' : '🔊 Sound';

  // Contract banner.
  const contract = currentContract(state);
  $('contract').className = `contract${state.contractDoneToday ? ' done' : ''}`;
  $('contract').innerHTML = `
    <span class="contract-ico">📜</span>
    <span class="contract-text"><b>Today's contract:</b> ${contract.text}</span>
    <span class="contract-bonus">bonus +${contract.bonus} 🪙</span>
    <span class="contract-stamp">${state.contractDoneToday ? '✓ DONE' : `Day ${state.day} of ${TOTAL_DAYS}`}</span>`;

  // Market tiles.
  $('market').innerHTML = state.market.map((tile, i) => {
    if (!tile) return '<button class="tile empty" disabled>—</button>';
    const afford = state.coins >= tile.price;
    const full = state.rack.length >= RACK_SIZE;
    return `<button class="tile${tile.bargain ? ' bargain' : ''}${!afford || full ? ' cant' : ''}" data-i="${i}" title="${tile.letter} is worth ${LETTER_VALUES[tile.letter]} in a word">
      <span class="tile-letter">${tile.letter}</span>
      <span class="tile-value">${LETTER_VALUES[tile.letter]} pt</span>
      <span class="tile-price">${coin(tile.price)} ${trend(tile)}</span>
      ${tile.bargain ? '<span class="tile-tag">BARGAIN</span>' : ''}
    </button>`;
  }).join('');
  $('market').querySelectorAll('.tile[data-i]').forEach((el) => {
    el.addEventListener('click', () => handlers.buy(Number(el.dataset.i)));
  });

  // Rack slots.
  $('rack-count').textContent = `${state.rack.length} / ${RACK_SIZE}`;
  let rackHtml = '';
  for (let i = 0; i < RACK_SIZE; i += 1) {
    const letter = state.rack[i];
    const used = state.word.includes(i);
    rackHtml += letter === undefined
      ? '<div class="slot empty"></div>'
      : `<button class="slot${used ? ' used' : ''}" data-i="${i}" title="${letter} — ${LETTER_VALUES[letter]} pt">
          <span class="slot-letter">${letter}</span><span class="slot-value">${LETTER_VALUES[letter]}</span>
        </button>`;
  }
  $('rack').innerHTML = rackHtml;
  $('rack').querySelectorAll('.slot[data-i]').forEach((el) => {
    el.addEventListener('click', () => {
      if (state.tossing) handlers.toss(Number(el.dataset.i));
      else handlers.addToWord(Number(el.dataset.i));
    });
  });
  const tossBtn = $('btn-toss');
  tossBtn.classList.toggle('armed', !!state.tossing);
  tossBtn.textContent = state.tossing ? '🗑 Click a letter to toss…' : '🗑 Toss';

  // Word bar: chips, live value, sell button state.
  const word = spelledWord(state);
  $('word-chips').innerHTML = word.length === 0
    ? '<span class="word-empty">spell a word from your rack…</span>'
    : [...word].map((ch, pos) => `<button class="chip" data-pos="${pos}" title="click to remove">${ch}</button>`).join('');
  $('word-chips').querySelectorAll('.chip').forEach((el) => {
    el.addEventListener('click', () => handlers.removeFromWord(Number(el.dataset.pos)));
  });
  const valueEl = $('word-value');
  if (word.length === 0) {
    valueEl.innerHTML = '';
  } else if (word.length < MIN_WORD_LEN) {
    valueEl.innerHTML = `<span class="val-dim">${word.length} letters — needs ${MIN_WORD_LEN}+</span>`;
  } else if (!WORDS.has(word)) {
    valueEl.innerHTML = `<span class="val-bad">"${word}" is not in the ledger</span>`;
  } else {
    const value = saleValue(word);
    valueEl.innerHTML = `<span class="val-good">worth <b>${coin(value)}</b></span>`;
  }
  $('btn-sell').disabled = word.length < MIN_WORD_LEN || !WORDS.has(word);
  $('wordbar').classList.toggle('shake', false);

  // Message + log.
  const msg = $('message');
  msg.textContent = state.message;
  msg.className = `message ${state.messageKind}`;
  $('log').innerHTML = state.log.length === 0
    ? '<li class="log-empty">Nothing sold yet — buy some letters and spell your first word.</li>'
    : state.log.map((line) => `<li>${line}</li>`).join('');

  // Screens.
  $('overlay-title').classList.toggle('hidden', state.screen !== 'title');
  $('overlay-over').classList.toggle('hidden', state.screen !== 'over');
  if (state.screen === 'over') {
    $('over-title').textContent = finalTitle(state);
    $('over-coins').textContent = `You finish with ${coin(state.coins)} — ${state.wordsSold} words sold`;
    $('over-stats').innerHTML = `
      <div class="res"><span>Final coins</span><b>${coin(state.coins)}</b></div>
      <div class="res"><span>Words sold</span><b>${state.wordsSold}</b></div>
      <div class="res"><span>Best word</span><b>${state.bestWord ?? '—'}${state.bestWord ? ` (+${state.bestSale})` : ''}</b></div>
      <div class="res"><span>Contracts done</span><b>${state.contractsDone} / ${TOTAL_DAYS}</b></div>
      <div class="res"><span>Total earned</span><b>${coin(state.totalEarned)}</b></div>`;
  }
}

// A floating "+48 🪙" that rises from the word bar when a word sells.
export function coinBurst(text) {
  const bar = $('wordbar');
  if (!bar) return;
  const el = document.createElement('div');
  el.className = 'burst';
  el.textContent = text;
  bar.appendChild(el);
  window.setTimeout(() => el.remove(), 1400);
}

// Shake the word bar to say "that word does not sell".
export function shakeWordBar() {
  const bar = $('wordbar');
  if (!bar) return;
  bar.classList.remove('shake');
  void bar.offsetWidth; // restart the animation
  bar.classList.add('shake');
}

export function showHelp(show) {
  $('overlay-help').classList.toggle('hidden', !show);
}
