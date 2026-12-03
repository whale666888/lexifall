# Lexifall — Catch the rain. Spell the storm.

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/whale666888/lexifall/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/whale666888/lexifall/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game for make.fun's **Build a Word Game People Want to Play** bounty
($100, top 10 paid, top 10 hosted on makefun.gg).

## The game in one sentence

Letters rain from the sky into a tray; type or click them to claim tiles, press
ENTER to score a real word — chain words before the combo timer runs out, and
don't let the tray flood.

## Rules

1. Letters rain into the tray — type them (or click the tiles) to claim them.
2. ENTER scores a real word of 3+ letters. Longer words and rarer letters
   (J, Q, X, Z pay 8–10) pay more; the score is letter values × a length bonus
   × your combo multiplier.
3. Chain words before the 6-second combo timer runs out — each word raises the
   combo up to ×5. A bad word or a lapsed timer drops it back to ×1.
4. Every 5 words the rain falls faster (level up, +50 points). When a new tile
   lands with no free tray slot, the tray floods and the game ends.

## The twist

Every word you score seeds the next word's letters into the storm: the rain
drops the letters of a short word right after you score, so the next word is
always near — the game feeds you, it never starves you.

## Modes

- **Daily** — everyone gets the same rain today (seeded by the date); best
  score for the day is kept in the browser.
- **Endless** — a random storm; best score kept in the browser.

## Controls

- Type letters (or click tiles) to claim · ENTER (or click the word bar) to
  score · Backspace to undo · Space for a hint (15 s cooldown) · Esc to pause
  · SND button to mute. Synthesized blips only — no sound files, no network.

## Files

- `game/index.html` — the page; `game/src/` — one file per job:
  `config.js` (tuning), `random.js` (seeded RNG + daily seed), `words.js`
  (4,500-word list), `letters.js` (values, drop weights, word search),
  `world.js` (rain, tray, scoring, combo, levels), `input.js` (keyboard +
  pointer), `render.js` (all screens), `shots.js` (deterministic screenshot
  scenes), `main.js` (boot + loop).
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — 3 real renders of the game (title, mid-game, game over).
- `serve.ts` — local static server (`node serve.ts`, http://localhost:8080).

## Word list

`game/src/words.js` holds the 4,500 most frequent English words of 3–8
letters, in frequency order, taken from the 20,000-word frequency list at
first20hours/google-10000-english (`20k.txt`). Words are data, not code.
