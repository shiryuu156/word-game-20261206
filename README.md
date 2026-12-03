# word-game-20261206

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/shiryuu156/word-game-20261206/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/shiryuu156/word-game-20261206/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Letter Ledger — a word game with a live letter market: buy letters low, spell words from your rack, sell them high. An original browser game that plays offline in a desktop browser from its own files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network request: `game/` is plain static files.

## How to play

- **🪙 BUY** — Click a market tile to buy its letter. Common letters are cheap; rare ones (Q, Z, J, X) cost more — and sell for far more.
- **🔤 SPELL** — Click your rack letters, or just type. Each letter can be used once per word.
- **💰 SELL** — Press Enter. A word pays its letters' value × its length, so long words and rare letters are where the money is.
- **📜 CONTRACT** — Every day brings one contract (sell a 5-letter word, use a Q…). Fill it for a bonus before the day ends.
- **📈 THE MARKET MOVES** — Prices drift overnight. A bargain today may be dear tomorrow — buy low, sell high.
- **🗑 STUCK?** — Toss a rack letter back for 1 🪙 (click Toss, then the letter) when nothing spells.

8 market days, your rack holds 7 letters, words need 3+ letters, no timer — play at your own pace. Finish with the most coins to earn the best title, from Penny Pincher to Word Tycoon.

## Controls

Type letters to spell · Enter sells · Backspace clears the word · ? shows help · click End day to move to the next day. Mouse works for everything: click market tiles to buy, rack letters to spell, word chips to remove a letter.

---

<sub>Entered on [make.fun](https://make.fun/?ref=j2pfqd18&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
