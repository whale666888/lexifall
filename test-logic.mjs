// Logic tests for Lexifall: run with `node test-logic.mjs`. No DOM, no browser.
import { createRandom } from './game/src/random.js';
import { createWorld, EVENT_OVER } from './game/src/world.js';
import { isWord, findWord, countLetters, canForm, randomLetter } from './game/src/letters.js';
import { WORDS, WORD_SET } from './game/src/words.js';

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass += 1; console.log(`ok   ${name}`); }
  else { fail += 1; console.log(`FAIL ${name} ${extra}`); }
}

// Word list sanity
check('word list has 4500 words', WORDS.length === 4500, `got ${WORDS.length}`);
check('all words 3-8 letters a-z', WORDS.every((w) => /^[a-z]{3,8}$/.test(w)));
check('CAT is a word', isWord('CAT'));
check('RAIN is a word', isWord('RAIN'));
check('ZZZ is not a word', !isWord('ZZZ'));
check('XY is too short', !isWord('XY'));
check('WORD_SET matches WORDS', WORD_SET.size === WORDS.length);

// Letter helpers
check('canForm RAIN from RAIN+X', canForm('RAIN', countLetters(['R', 'A', 'I', 'N', 'X'])));
check('cannot form RAIN without N', !canForm('RAIN', countLetters(['R', 'A', 'I', 'X'])));
check('findWord finds a word in a rich tray', findWord(countLetters('RAINSTORM'.split('')), 3) !== null);
check('findWord returns null for junk', findWord(countLetters(['Z', 'Q', 'J']), 3) === null);
const rng = createRandom(7);
const drops = {};
for (let i = 0; i < 20000; i += 1) {
  const l = randomLetter(rng);
  drops[l] = (drops[l] || 0) + 1;
}
check('drop distribution: E most common', drops.E > drops.T && drops.T > drops.A, JSON.stringify({ E: drops.E, T: drops.T, A: drops.A }));
check('drop distribution: Q rare', (drops.Q || 0) < 50, `Q=${drops.Q}`);

// Strong autopilot: 60 s of play should score, level up, and not flood.
function autopilot(world, seconds, actEvery) {
  let nextAct = 0;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) {
    world.step(1 / 60);
    if (world.state.over) break;
    if (world.state.time >= nextAct) {
      nextAct += actEvery;
      const word = world.findBestWord();
      if (word !== null) {
        for (const ch of word) world.typeLetter(ch);
        world.submit();
      }
    }
  }
  return world.state;
}
const w1 = createWorld(createRandom(1), 'daily');
const s1 = autopilot(w1, 60, 0.4);
console.log(`diag 60s pilot: score=${s1.score} words=${s1.wordsCleared} level=${s1.level} bestCombo=${s1.bestCombo} longest=${s1.longestWord} tray=${s1.slots.filter((t) => t !== null).length}`);
check('strong pilot 60s: scored', s1.score > 100, `score=${s1.score}`);
check('strong pilot 60s: words cleared', s1.wordsCleared >= 5, `words=${s1.wordsCleared}`);
check('strong pilot 60s: level up', s1.level >= 2, `level=${s1.level}`);
check('strong pilot 60s: not flooded', !s1.over);
check('strong pilot 60s: best combo > 1', s1.bestCombo > 1, `bestCombo=${s1.bestCombo}`);
check('strong pilot 60s: longest word >= 3', s1.longestWord.length >= 3, `longest=${s1.longestWord}`);

// Determinism: same seed + same actions => same outcome.
const w2a = createWorld(createRandom(1), 'daily');
const s2a = autopilot(w2a, 30, 0.4);
const w2b = createWorld(createRandom(1), 'daily');
const s2b = autopilot(w2b, 30, 0.4);
check('determinism: same seed same score', s2a.score === s2b.score, `${s2a.score} vs ${s2b.score}`);
check('determinism: same tray', JSON.stringify(s2a.slots.map((t) => (t ? t.letter : null))) === JSON.stringify(s2b.slots.map((t) => (t ? t.letter : null))));
const w2c = createWorld(createRandom(2), 'daily');
const s2c = autopilot(w2c, 30, 0.4);
check('different seed gives different game', s2a.score !== s2c.score || JSON.stringify(s2a.slots) !== JSON.stringify(s2c.slots));

// Weak pilot: floods eventually.
const w3 = createWorld(createRandom(1), 'daily');
let weakSteps = 0;
{
  let nextAct = 0;
  while (!w3.state.over && weakSteps < 600 * 60) {
    w3.step(1 / 60);
    weakSteps += 1;
    if (w3.state.time >= nextAct) {
      nextAct += 8;
      const counts = countLetters(w3.trayLetters());
      let short = null;
      for (const word of WORDS) {
        if (word.length === 3 && canForm(word.toUpperCase(), counts)) { short = word.toUpperCase(); break; }
      }
      if (short !== null) {
        for (const ch of short) w3.typeLetter(ch);
        w3.submit();
      }
    }
  }
}
check('weak pilot floods', w3.state.over, `after ${weakSteps / 60}s, score=${w3.state.score}`);
check('weak pilot floods within 600s', weakSteps < 600 * 60);

// Submit validation paths.
const w4 = createWorld(createRandom(5), 'daily');
w4.step(1 / 60);
check('submit empty word rejected', w4.submit().ok === false);
const w5 = createWorld(createRandom(5), 'daily');
// force tiles: drive time until at least 3 tray tiles exist, then claim a non-word.
for (let i = 0; i < 60 * 12 && w5.trayLetters().length < 6; i += 1) w5.step(1 / 60);
const letters = w5.trayLetters();
const counts = countLetters(letters);
let nonWord = null;
outer: for (let a = 0; a < letters.length; a += 1) {
  for (let b = 0; b < letters.length; b += 1) {
    for (let c = 0; c < letters.length; c += 1) {
      const cand = letters[a] + letters[b] + letters[c];
      if (canForm(cand, counts) && !isWord(cand)) { nonWord = cand; break outer; }
    }
  }
}
if (nonWord !== null) {
  let claimedAll = true;
  for (const ch of nonWord) claimedAll = w5.typeLetter(ch) && claimedAll;
  check('non-word test: all letters claimed', claimedAll, nonWord);
  const r = w5.submit();
  check('submit non-word rejected', r.ok === false && r.reason === 'not-word', JSON.stringify(r));
  check('non-word resets combo', w5.state.combo === 1);
} else {
  console.log('skip non-word test: no non-word formable (unlikely)');
}

// Hint: after play, a hint is a real word the tray can spell.
const w6 = createWorld(createRandom(3), 'daily');
autopilot(w6, 20, 0.5);
const hint = w6.useHint();
if (hint !== null) {
  check('hint is a word', isWord(hint), hint);
  check('hint is formable from tray', canForm(hint, countLetters(w6.trayLetters())), hint);
  check('hint cooldown blocks second hint', w6.useHint() === null);
} else {
  console.log('note: no hint found at 20s (tray had no word) — acceptable');
}

// Combo timer: combo drops when the window lapses.
const w7 = createWorld(createRandom(9), 'daily');
autopilot(w7, 10, 0.4);
check('combo built up', w7.state.combo > 1 || w7.state.bestCombo > 1, `combo=${w7.state.combo}`);
for (let i = 0; i < 60 * 8; i += 1) w7.step(1 / 60);
check('combo lapses after 6s idle', w7.state.combo === 1, `combo=${w7.state.combo}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
