// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (find a word
// the tray can spell, type it, score it), so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { countLetters, canForm } from './letters.js';
import { WORDS } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const PLAY_ACT_EVERY = 2.5;
const END_ACT_EVERY = 8;

/** Any 3-letter word the tray can spell, for the end scene's hurried player. */
function findShortWord(counts) {
  for (const word of WORDS) {
    if (word.length !== 3) continue;
    if (canForm(word.toUpperCase(), counts)) return word.toUpperCase();
  }
  return null;
}

/**
 * The word a casual player would take: the shortest word the tray can spell (3 or 4
 * letters first), so the play scene keeps a full tray the way a human game does — the
 * longest-word autopilot drains it dry.
 */
function findPlayWord(counts) {
  for (let len = 3; len <= 4; len += 1) {
    for (const word of WORDS) {
      if (word.length !== len) continue;
      if (canForm(word.toUpperCase(), counts)) return word.toUpperCase();
    }
  }
  return null;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    let nextAct = 0;
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      world.step(STEP);
      if (world.state.over) break;
      if (world.state.time >= nextAct) {
        nextAct += PLAY_ACT_EVERY;
        const word = findPlayWord(countLetters(world.trayLetters()));
        if (word !== null) {
          for (const ch of word) world.typeLetter(ch);
          world.submit();
        }
      }
    }
    // Leave a word half-typed, so the frame shows the word bar in use. Fall back to
    // any two tray tiles when no word is waiting.
    const word = world.findBestWord();
    if (word !== null && word.length >= 2) {
      world.typeLetter(word[0]);
      world.typeLetter(word[1]);
    } else {
      const tray = world.trayLetters();
      if (tray.length >= 2) {
        world.typeLetter(tray[0]);
        world.typeLetter(tray[1]);
      }
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  let nextAct = 0;
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    world.step(STEP);
    if (world.state.over) break;
    if (world.state.time >= nextAct) {
      nextAct += END_ACT_EVERY;
      const word = findShortWord(countLetters(world.trayLetters()));
      if (word !== null) {
        for (const ch of word) world.typeLetter(ch);
        world.submit();
      }
    }
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
