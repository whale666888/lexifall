// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The tray at the bottom: 2 rows of 18 slots. A tile that lands with no free slot floods the game. */
export const TRAY = {
  cols: 18,
  rows: 2,
  tile: 52,
  pitch: 60,
  x0: 104,
  y0: 604,
  capacity: 36,
  /** Past this many tiles the danger line flashes. */
  dangerAt: 28,
};

/** A submitted word must be at least this long. */
export const MIN_WORD = 3;

/** Falling speed and spawn rate per level. */
export const RAIN = {
  fallSpeed: 210,
  fallSpeedPerLevel: 22,
  spawnInterval: 1.35,
  spawnScalePerLevel: 0.93,
  minSpawnInterval: 0.5,
};

/** Combo: seconds a chain stays alive after a word, and the highest multiplier. */
export const COMBO = { window: 6, max: 5 };

/** Words cleared before the rain speeds up, and the points a level-up pays. */
export const LEVEL = { wordsPerLevel: 5, max: 12, bonus: 50 };

/** Hint: seconds between hints, and how long a hint stays on screen. */
export const HINT = { cooldown: 15, showFor: 4 };

/** How many tiles the storm seeds with the letters of one short word after each word you score. */
export const SEED_WORD = { min: 3, max: 4 };

export const PALETTE = {
  skyTop: '#141a2e',
  skyBottom: '#1d3a4a',
  ground: '#10141f',
  tray: '#1a2233',
  trayLine: '#2c3a55',
  danger: '#e5534b',
  tile: '#2e4a6b',
  tileTop: '#3d6391',
  tileRare: '#8a6d2f',
  tileRareTop: '#b08d3e',
  tileClaimed: '#c9a227',
  tileClaimedTop: '#e8c34a',
  tileHint: '#7ee787',
  text: '#eef1f5',
  muted: '#93a0b5',
  gold: '#f2c94c',
  green: '#7ee787',
  red: '#ff7b72',
  panel: '#1c2436',
  panelEdge: '#33415e',
  wordBar: '#232f47',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where best scores are kept between visits (this browser only). */
export const BEST_ENDLESS_KEY = 'lexifall.best.endless';
export const BEST_DAILY_KEY = 'lexifall.best.daily';
export const DAILY_KEY_PREFIX = 'lexifall.daily.';
export const MUTE_KEY = 'lexifall.muted';
