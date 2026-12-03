// The game itself: rain, tray, words, score, combo and levels. Pure logic, no screen and no
// input: the loop steps it in fixed 1/60 s slices and reads the events it returns. A tile
// falls from the sky into the first free tray slot; type its letter to claim it, Enter to
// score the word. When a new tile lands with no free slot, the tray floods and the game ends.
import { COMBO, HINT, LEVEL, MIN_WORD, RAIN, SEED_WORD, STEP, TRAY } from './config.js';
import { createRandom } from './random.js';
import { LETTER_VALUE, canForm, countLetters, findWord, isWord, randomLetter } from './letters.js';
import { WORDS } from './words.js';

export const EVENT_SCORE = 1;
export const EVENT_INVALID = 2;
export const EVENT_LEVEL = 4;
export const EVENT_OVER = 8;
export const EVENT_LAND = 16;
export const EVENT_TYPE = 32;
export const EVENT_HINT = 64;
export const EVENT_COMBO_LOST = 128;

/** Short words the storm seeds after each word you score, so the next word is always near. */
const SHORT_WORDS = WORDS.filter((w) => w.length >= SEED_WORD.min && w.length <= SEED_WORD.max);

export function slotX(index) {
  return TRAY.x0 + (index % TRAY.cols) * TRAY.pitch;
}

export function slotY(index) {
  return TRAY.y0 + Math.floor(index / TRAY.cols) * TRAY.pitch;
}

export function createWorld(random, mode = 'endless') {
  const state = {
    mode,
    time: 0,
    level: 1,
    score: 0,
    combo: 1,
    comboTimer: 0,
    bestCombo: 1,
    wordsCleared: 0,
    wordsThisLevel: 0,
    longestWord: '',
    wordsFound: [],
    slots: new Array(TRAY.capacity).fill(null),
    claimed: [],
    spawnTimer: 0.8,
    seedQueue: [],
    particles: [],
    floaters: [],
    banner: null,
    message: null,
    hintWord: '',
    hintUntil: 0,
    hintTiles: [],
    hintCooldownUntil: 0,
    shake: 0,
    over: false,
    overAt: 0,
  };
  let nextId = 1;

  function trayCount() {
    let n = 0;
    for (let i = 0; i < state.slots.length; i += 1) if (state.slots[i] !== null) n += 1;
    return n;
  }

  function firstFreeSlot() {
    for (let i = 0; i < state.slots.length; i += 1) {
      if (state.slots[i] === null) return i;
    }
    return -1;
  }

  function fallSpeed() {
    return RAIN.fallSpeed + (state.level - 1) * RAIN.fallSpeedPerLevel;
  }

  function spawnInterval() {
    return Math.max(RAIN.minSpawnInterval, RAIN.spawnInterval * Math.pow(RAIN.spawnScalePerLevel, state.level - 1));
  }

  function nextLetter() {
    if (state.seedQueue.length > 0) return state.seedQueue.shift();
    return randomLetter(random);
  }

  function spawnTile() {
    const slot = firstFreeSlot();
    if (slot < 0) {
      state.over = true;
      state.overAt = state.time;
      return false;
    }
    const letter = nextLetter();
    const tile = {
      id: nextId,
      letter,
      value: LETTER_VALUE[letter],
      x: slotX(slot),
      y: -TRAY.tile,
      slot,
      state: 'falling',
      vy: fallSpeed(),
    };
    nextId += 1;
    state.slots[slot] = tile;
    return true;
  }

  function unclaimAll() {
    for (const tile of state.claimed) tile.state = 'tray';
    state.claimed = [];
  }

  function burst(tile, color) {
    for (let i = 0; i < 6; i += 1) {
      state.particles.push({
        x: tile.x + TRAY.tile / 2,
        y: tile.y + TRAY.tile / 2,
        vx: (random() - 0.5) * 320,
        vy: -40 - random() * 220,
        life: 0.5 + random() * 0.4,
        maxLife: 0.9,
        color,
        size: 3 + random() * 4,
      });
    }
  }

  function setMessage(text, kind = 'info', seconds = 1.6) {
    state.message = { text, kind, until: state.time + seconds };
  }

  function reset() {
    state.time = 0;
    state.level = 1;
    state.score = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.bestCombo = 1;
    state.wordsCleared = 0;
    state.wordsThisLevel = 0;
    state.longestWord = '';
    state.wordsFound = [];
    state.slots = new Array(TRAY.capacity).fill(null);
    state.claimed = [];
    state.spawnTimer = 0.8;
    state.seedQueue = [];
    state.particles = [];
    state.floaters = [];
    state.banner = null;
    state.message = null;
    state.hintWord = '';
    state.hintUntil = 0;
    state.hintTiles = [];
    state.hintCooldownUntil = 0;
    state.shake = 0;
    state.over = false;
    state.overAt = 0;
    nextId = 1;
    // Seed the opening: the first drops carry the letters of two short words (with a
    // couple of random letters mixed in), so the first word is minutes away, not ages.
    const opener = () => SHORT_WORDS[Math.floor(random() * SHORT_WORDS.length)];
    for (const ch of opener()) state.seedQueue.push(ch.toUpperCase());
    state.seedQueue.push(randomLetter(random), randomLetter(random));
    for (const ch of opener()) state.seedQueue.push(ch.toUpperCase());
  }

  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (state.banner !== null && state.time > state.banner.until) state.banner = null;
    if (state.message !== null && state.time > state.message.until) state.message = null;
    if (state.hintWord !== '' && state.time > state.hintUntil) {
      state.hintWord = '';
      state.hintTiles = [];
    }

    if (state.combo > 1) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
        state.comboTimer = 0;
        setMessage('combo lost', 'bad');
        events |= EVENT_COMBO_LOST;
      }
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer += spawnInterval();
      if (!spawnTile()) events |= EVENT_OVER;
    }

    for (let i = 0; i < state.slots.length; i += 1) {
      const tile = state.slots[i];
      if (tile === null || tile.state !== 'falling') continue;
      tile.y += tile.vy * dt;
      if (tile.y >= slotY(tile.slot)) {
        tile.y = slotY(tile.slot);
        tile.state = 'tray';
        events |= EVENT_LAND;
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 46 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    return events;
  }

  /** Claim the first unclaimed tray tile with this letter; false when there is none. */
  function typeLetter(letter) {
    if (state.over) return false;
    for (let i = 0; i < state.slots.length; i += 1) {
      const tile = state.slots[i];
      if (tile !== null && tile.state === 'tray' && tile.letter === letter) {
        tile.state = 'claimed';
        state.claimed.push(tile);
        return true;
      }
    }
    return false;
  }

  function backspace() {
    const tile = state.claimed.pop();
    if (tile === undefined) return false;
    tile.state = 'tray';
    return true;
  }

  function currentWord() {
    return state.claimed.map((t) => t.letter).join('');
  }

  function trayLetters() {
    const letters = [];
    for (const tile of state.slots) {
      if (tile !== null && tile.state === 'tray') letters.push(tile.letter);
    }
    return letters;
  }

  function findBestWord() {
    return findWord(countLetters(trayLetters()), MIN_WORD);
  }

  /**
   * Score the claimed word. A valid word clears its tiles, pays letter values times a
   * length bonus times the combo, raises the combo and seeds the next word's letters.
   * A bad word shakes the word bar, drops the combo and frees the tiles.
   */
  function submit() {
    if (state.over) return { ok: false, reason: 'over' };
    const word = currentWord();
    if (word === '') return { ok: false, reason: 'empty' };
    if (word.length < MIN_WORD) {
      state.shake = 1;
      setMessage('too short — 3 letters or more', 'bad');
      state.combo = 1;
      state.comboTimer = 0;
      unclaimAll();
      return { ok: false, reason: 'short' };
    }
    if (!isWord(word)) {
      state.shake = 1;
      setMessage(`"${word}" is not a word`, 'bad');
      state.combo = 1;
      state.comboTimer = 0;
      unclaimAll();
      return { ok: false, reason: 'not-word' };
    }
    let letters = 0;
    let cx = 0;
    let cy = 0;
    for (const tile of state.claimed) {
      letters += tile.value;
      cx += tile.x + TRAY.tile / 2;
      cy += tile.y + TRAY.tile / 2;
      burst(tile, tile.value >= 5 ? '#f2c94c' : '#7ee787');
      state.slots[tile.slot] = null;
    }
    cx /= state.claimed.length;
    cy /= state.claimed.length;
    const multiplier = state.combo;
    const points = Math.round(letters * (1 + 0.5 * (word.length - MIN_WORD)) * multiplier * 2);
    state.score += points;
    state.wordsCleared += 1;
    state.wordsThisLevel += 1;
    state.wordsFound.push(word);
    if (word.length > state.longestWord.length) state.longestWord = word;
    state.floaters.push({ x: cx, y: cy, text: `+${points}`, life: 1.1, maxLife: 1.1, color: '#f2c94c', size: 34 });
    state.claimed = [];
    state.combo = Math.min(state.combo + 1, COMBO.max);
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.comboTimer = COMBO.window;
    const seedWord = SHORT_WORDS[Math.floor(random() * SHORT_WORDS.length)];
    for (const ch of seedWord) state.seedQueue.push(ch.toUpperCase());
    let events = EVENT_SCORE;
    if (state.wordsThisLevel >= LEVEL.wordsPerLevel && state.level < LEVEL.max) {
      state.level += 1;
      state.wordsThisLevel = 0;
      state.score += LEVEL.bonus;
      state.banner = { text: `LEVEL ${state.level}`, sub: 'the rain falls faster', until: state.time + 2 };
      events |= EVENT_LEVEL;
    }
    return { ok: true, word, points, events };
  }

  /** Highlight one word the tray can spell; free, but it waits out a cooldown. */
  function useHint() {
    if (state.over) return null;
    if (state.time < state.hintCooldownUntil) return null;
    const word = findBestWord();
    if (word === null) {
      setMessage('no word in the tray yet — wait for rain', 'info');
      state.hintCooldownUntil = state.time + 3;
      return null;
    }
    const tiles = [];
    const used = new Set();
    for (const ch of word) {
      for (let i = 0; i < state.slots.length; i += 1) {
        const tile = state.slots[i];
        if (tile !== null && tile.state === 'tray' && tile.letter === ch && !used.has(tile.id)) {
          used.add(tile.id);
          tiles.push(tile.id);
          break;
        }
      }
    }
    state.hintWord = word;
    state.hintTiles = tiles;
    state.hintUntil = state.time + HINT.showFor;
    state.hintCooldownUntil = state.time + HINT.cooldown;
    return word;
  }

  reset();

  return {
    state,
    reset,
    step,
    typeLetter,
    backspace,
    currentWord,
    trayLetters,
    findBestWord,
    submit,
    useHint,
    trayCount,
  };
}

/** A fresh world for a seed, the way main.js builds one. */
export function createSeededWorld(seed, mode) {
  return createWorld(createRandom(seed), mode);
}

export { STEP };
