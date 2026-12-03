// Keyboard and pointer input. Letters are queued in the order typed (a press between two
// frames is never lost); one-shot presses (submit, pause, hint, confirm) are bit flags
// taken once by the loop. Clicks come back in CSS pixels relative to the canvas; the
// renderer turns them into playfield coordinates.
//
// Every letter key types its letter — P, H and M included, since words need them. So the
// action keys are the ones no word needs: ENTER scores, BACKSPACE undoes, SPACE hints,
// ESCAPE pauses. (An earlier version bound P/H/M to actions first and the letter branch
// swallowed them: pressing P typed a P and never paused. The order below checks the
// action keys before the letter branch.)
export const ACTION_SUBMIT = 1;
export const ACTION_BACKSPACE = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_HINT = 16;

export function createInput(target) {
  let letters = [];
  let actions = 0;
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'Backspace') {
      if (!event.repeat) actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_SUBMIT | ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'Space') {
      if (!event.repeat) actions |= ACTION_HINT | ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (/^Key[A-Z]$/.test(event.code)) {
      if (!event.repeat) letters.push(event.code.slice(3));
      event.preventDefault();
    }
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return {
    /** Letters typed since the last call, in order. */
    takeLetters() {
      const taken = letters;
      letters = [];
      return taken;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in CSS pixels relative to the canvas. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
