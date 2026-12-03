// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the rain. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_DAILY_KEY, BEST_ENDLESS_KEY, DAILY_KEY_PREFIX, MUTE_KEY, STEP, TRAY } from './config.js';
import { createRandom, dailyLabel, dailySeed } from './random.js';
import { createWorld, EVENT_COMBO_LOST, EVENT_INVALID, EVENT_LEVEL, EVENT_OVER, EVENT_SCORE } from './world.js';
import { ACTION_BACKSPACE, ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE, ACTION_SUBMIT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const dateLabel = dailyLabel();

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readStored(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveStored(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): best scores then last this visit only.
  }
}

function bestKey(mode) {
  return mode === 'daily' ? DAILY_KEY_PREFIX + dateLabel : BEST_ENDLESS_KEY;
}

// ---- sound: tiny synthesized blips, no files, no network. ----
let audioCtx = null;
let muted = readStored(MUTE_KEY) === 1;

function ensureAudio() {
  if (muted) return;
  if (audioCtx === null) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx !== null && audioCtx.state === 'suspended') audioCtx.resume();
}

function tone(freq, dur = 0.08, type = 'sine', gain = 0.1, delay = 0) {
  if (muted || audioCtx === null) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function soundFor(events) {
  if (events & EVENT_SCORE) {
    [523, 659, 784].forEach((f, i) => tone(f, 0.09, 'sine', 0.11, i * 0.06));
  }
  if (events & EVENT_INVALID) tone(140, 0.18, 'sawtooth', 0.09);
  if (events & EVENT_LEVEL) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.1, 'sine', 0.11, i * 0.07));
  if (events & EVENT_OVER) [392, 330, 262, 196].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, i * 0.12));
  if (events & EVENT_COMBO_LOST) tone(220, 0.12, 'triangle', 0.07);
}

function runShot(name) {
  const world = createWorld(createRandom(seed), 'daily');
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, {
      best: scene.best,
      bestDaily: scene.best,
      bestEndless: 0,
      mode: 'daily',
      dateLabel,
      muted,
      newBest: scene.screen === SCREEN_OVER,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = 'daily';
  let world = createWorld(createRandom(dailySeed()), 'daily');
  let best = readStored(bestKey(mode));
  let bestDaily = readStored(DAILY_KEY_PREFIX + dateLabel);
  let bestEndless = readStored(BEST_ENDLESS_KEY);
  let newBest = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame(nextMode) {
    mode = nextMode;
    const nextSeed = mode === 'daily' ? dailySeed() : Math.floor(Math.random() * 4294967296);
    world = createWorld(createRandom(nextSeed), mode);
    best = readStored(bestKey(mode));
    newBest = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(mode === 'daily' ? `Daily challenge ${dateLabel}. Type letters to claim tiles.` : 'Endless storm. Type letters to claim tiles.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      newBest = true;
      saveStored(bestKey(mode), best);
      if (mode === 'daily') bestDaily = best;
      else bestEndless = best;
    }
    announce(`Flooded. Score ${world.state.score}. Best ${best}.`);
  }

  function info() {
    return { best, bestDaily, bestEndless, mode, dateLabel, muted, newBest };
  }

  function hint() {
    const word = world.useHint();
    if (word !== null) {
      tone(880, 0.06, 'sine', 0.07);
      announce(`Hint: ${word}.`);
    }
  }

  function toggleMute() {
    muted = !muted;
    saveStored(MUTE_KEY, muted ? 1 : 0);
    if (!muted) ensureAudio();
  }

  function submitWord() {
    const result = world.submit();
    if (result.ok) {
      soundFor(result.events ?? EVENT_SCORE);
      if (result.events & EVENT_OVER) endGame();
    } else if (result.reason === 'short' || result.reason === 'not-word') {
      soundFor(EVENT_INVALID);
    }
  }

  /** A click on a tray tile claims it; on a claimed tile frees it; on the word bar scores. */
  function clickPlay(logical) {
    if (logical.y >= 108 && logical.y <= 182 && logical.x >= 310 && logical.x <= 970) {
      submitWord();
      return;
    }
    for (let i = 0; i < world.state.slots.length; i += 1) {
      const tile = world.state.slots[i];
      if (tile === null) continue;
      if (logical.x >= tile.x && logical.x <= tile.x + TRAY.tile && logical.y >= tile.y && logical.y <= tile.y + TRAY.tile) {
        if (tile.state === 'tray') {
          world.typeLetter(tile.letter);
          tone(660, 0.04, 'square', 0.04);
        } else if (tile.state === 'claimed') {
          const at = world.state.claimed.indexOf(tile);
          if (at >= 0) {
            world.state.claimed.splice(at, 1);
            tile.state = 'tray';
          }
        }
        return;
      }
    }
    // Anywhere else: nothing. The HINT and PAUSE buttons sit in the top-right corner.
  }

  function handleInput() {
    const actions = input.takeActions();
    for (const letter of input.takeLetters()) {
      ensureAudio();
      if (screen !== SCREEN_PLAY) continue;
      if (world.typeLetter(letter)) tone(660, 0.04, 'square', 0.04);
    }
    for (const click of input.takeClicks()) {
      ensureAudio();
      const logical = renderer.cssToLogical(click.x, click.y);
      if (screen === SCREEN_TITLE) {
        const button = renderer.hitButton(click.x, click.y);
        if (button === 'daily') startGame('daily');
        else if (button === 'endless') startGame('endless');
      } else if (screen === SCREEN_PLAY) {
        const button = renderer.hitButton(click.x, click.y);
        if (button === 'hint') hint();
        else if (button === 'pause') {
          screen = SCREEN_PAUSED;
          announce('Paused.');
        } else if (button === 'sound') toggleMute();
        else clickPlay(logical);
      } else if (screen === SCREEN_PAUSED) {
        const button = renderer.hitButton(click.x, click.y);
        if (button === 'sound') toggleMute();
        else {
          screen = SCREEN_PLAY;
          announce('Playing.');
        }
      } else if (screen === SCREEN_OVER) {
        const button = renderer.hitButton(click.x, click.y);
        if (button === 'again') startGame(mode);
        else if (button === 'title') screen = SCREEN_TITLE;
      }
    }
    if (actions & ACTION_HINT && screen === SCREEN_PLAY) hint();
    if (actions & ACTION_BACKSPACE && screen === SCREEN_PLAY) world.backspace();
    if (actions & ACTION_SUBMIT && screen === SCREEN_PLAY) submitWord();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame(screen === SCREEN_OVER ? mode : 'daily');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & EVENT_SCORE) soundFor(EVENT_SCORE);
    if (events & EVENT_LEVEL) soundFor(EVENT_LEVEL);
    if (events & EVENT_COMBO_LOST) soundFor(EVENT_COMBO_LOST);
    if (events & EVENT_OVER) {
      soundFor(EVENT_OVER);
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleInput();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, info());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lexifall. Press Enter for today’s daily challenge, or click a mode.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
