// Everything the player sees, painted on one canvas. The playfield is a fixed 1280x720
// logical area scaled to the window; every screen (title, play, paused, game over) is
// drawn here, and the buttons it paints are the buttons a click can hit.
import { COMBO, FIELD, PALETTE, FONT, TRAY } from './config.js';
import { createRandom } from './random.js';
import { slotX, slotY } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_R = 10;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let dpr = 1;
  let buttons = [];

  // Fixed decoration: the same rain and clouds every run, so a screenshot repeats.
  const decorRandom = createRandom(12345);
  const streaks = [];
  for (let i = 0; i < 70; i += 1) {
    streaks.push({
      x: decorRandom() * FIELD.width,
      y: decorRandom() * FIELD.height,
      len: 14 + decorRandom() * 22,
      speed: 420 + decorRandom() * 260,
      alpha: 0.05 + decorRandom() * 0.10,
    });
  }
  const clouds = [];
  for (let i = 0; i < 5; i += 1) {
    clouds.push({
      x: decorRandom() * FIELD.width,
      y: 40 + decorRandom() * 150,
      w: 180 + decorRandom() * 220,
      speed: 6 + decorRandom() * 10,
    });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    scale = Math.min(vw / FIELD.width, vh / FIELD.height);
    const cssW = Math.floor(FIELD.width * scale);
    const cssH = Math.floor(FIELD.height * scale);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.floor(FIELD.width * scale * dpr);
    canvas.height = Math.floor(FIELD.height * scale * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function cssToLogical(cssX, cssY) {
    return { x: cssX / scale, y: cssY / scale };
  }

  function drawSmallButton(id, x, y, w, h, label) {
    buttons.push({ id, x, y, w, h });
    ctx.save();
    rr(ctx, x, y, w, h, 16);
    ctx.fillStyle = '#2c3a55';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#4a5a78';
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }

  function drawButton(id, x, y, w, h, label, sub, active) {
    buttons.push({ id, x, y, w, h });
    ctx.save();
    rr(ctx, x, y, w, h, 32);
    ctx.fillStyle = active ? '#c9a227' : '#2c3a55';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? '#f2c94c' : '#4a5a78';
    ctx.stroke();
    ctx.fillStyle = active ? '#1a2233' : PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, sub ? y + h / 2 - 12 : y + h / 2 + 1);
    if (sub) {
      ctx.fillStyle = active ? '#3a2f10' : PALETTE.muted;
      ctx.font = `400 17px ${FONT}`;
      ctx.fillText(sub, x + w / 2, y + h / 2 + 18);
    }
    ctx.restore();
  }

  function drawBackground(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(238,241,245,0.05)';
    for (const c of clouds) {
      const cx = ((c.x + time * c.speed) % (FIELD.width + 400)) - 200;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, c.w / 2, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#9db8d9';
    ctx.lineWidth = 1.5;
    for (const s of streaks) {
      const y = ((s.y + time * s.speed) % (FIELD.height + 40)) - 20;
      ctx.globalAlpha = s.alpha;
      ctx.beginPath();
      ctx.moveTo(s.x, y);
      ctx.lineTo(s.x - 3, y + s.len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawTile(tile, time) {
    const rare = tile.value >= 5;
    const claimed = tile.state === 'claimed';
    const hinted = tile.hint === true;
    const lift = claimed ? -6 : 0;
    const x = tile.x;
    const y = tile.y + lift;
    ctx.save();
    if (claimed) {
      ctx.shadowColor = '#f2c94c';
      ctx.shadowBlur = 18;
    } else if (hinted) {
      ctx.shadowColor = '#7ee787';
      ctx.shadowBlur = 14;
    }
    const g = ctx.createLinearGradient(x, y, x, y + TRAY.tile);
    if (claimed) {
      g.addColorStop(0, PALETTE.tileClaimedTop);
      g.addColorStop(1, PALETTE.tileClaimed);
    } else if (rare) {
      g.addColorStop(0, PALETTE.tileRareTop);
      g.addColorStop(1, PALETTE.tileRare);
    } else {
      g.addColorStop(0, PALETTE.tileTop);
      g.addColorStop(1, PALETTE.tile);
    }
    rr(ctx, x, y, TRAY.tile, TRAY.tile, TILE_R);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = hinted ? 3 : 1.5;
    ctx.strokeStyle = hinted ? PALETTE.green : (claimed ? '#f2c94c' : 'rgba(238,241,245,0.35)');
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.letter, x + TRAY.tile / 2, y + TRAY.tile / 2 + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(tile.value), x + TRAY.tile - 7, y + 15);
    ctx.restore();
  }

  function drawTray(state, time) {
    ctx.save();
    rr(ctx, 56, TRAY.y0 - 12, FIELD.width - 112, 124, 14);
    ctx.fillStyle = PALETTE.tray;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.trayLine;
    ctx.stroke();
    const filled = state.slots.filter((t) => t !== null).length;
    if (filled > 28) {
      const pulse = 0.45 + 0.4 * Math.sin(time * 6);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.danger;
      ctx.font = `800 19px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('TRAY NEARLY FULL', FIELD.width / 2, TRAY.y0 - 22);
      ctx.globalAlpha = 1;
      rr(ctx, 56, TRAY.y0 - 12, FIELD.width - 112, 124, 14);
      ctx.strokeStyle = PALETTE.danger;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    for (let i = 0; i < state.slots.length; i += 1) {
      const tile = state.slots[i];
      if (tile === null || tile.state === 'falling') {
        rr(ctx, slotX(i), slotY(i), TRAY.tile, TRAY.tile, TILE_R);
        ctx.fillStyle = 'rgba(238,241,245,0.05)';
        ctx.fill();
        continue;
      }
      tile.hint = state.hintTiles.includes(tile.id) && state.time < state.hintUntil;
      drawTile(tile, time);
    }
    ctx.restore();
  }

  function drawFalling(state) {
    for (let i = 0; i < state.slots.length; i += 1) {
      const tile = state.slots[i];
      if (tile !== null && tile.state === 'falling') drawTile(tile, state.time);
    }
  }

  function drawHud(state, info) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${state.score}`, 40, 34);
    ctx.textAlign = 'center';
    ctx.fillText(`LEVEL ${state.level}`, FIELD.width / 2, 34);
    ctx.textAlign = 'right';
    ctx.fillText(`BEST ${info.best}`, FIELD.width - 40, 34);
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText(info.mode === 'daily' ? `DAILY · ${info.dateLabel}` : 'ENDLESS', FIELD.width / 2, 60);
    // Combo meter under the score.
    ctx.textAlign = 'left';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = state.combo > 1 ? PALETTE.gold : PALETTE.muted;
    ctx.fillText(`COMBO x${state.combo}`, 40, 66);
    if (state.combo > 1) {
      const w = 130;
      const frac = Math.max(0, state.comboTimer / COMBO.window);
      rr(ctx, 40, 78, w, 8, 4);
      ctx.fillStyle = '#2c3a55';
      ctx.fill();
      rr(ctx, 40, 78, w * frac, 8, 4);
      ctx.fillStyle = PALETTE.gold;
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`WORDS ${state.wordsCleared}`, FIELD.width - 40, 66);
    drawSmallButton('hint', 972, 86, 84, 32, 'HINT');
    drawSmallButton('pause', 1064, 86, 84, 32, 'PAUSE');
    drawSmallButton('sound', 1156, 86, 84, 32, info.muted ? 'SND OFF' : 'SND ON');
    ctx.restore();
  }

  function drawWordBar(state) {
    const word = state.claimed.map((t) => t.letter).join('');
    const shakeX = state.shake > 0 ? Math.sin(state.time * 42) * 7 * state.shake : 0;
    const cx = FIELD.width / 2 + shakeX;
    const y = 108;
    ctx.save();
    rr(ctx, cx - 330, y, 660, 74, 16);
    ctx.fillStyle = PALETTE.wordBar;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = state.shake > 0 ? PALETTE.red : '#3a4a68';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (word === '') {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 22px ${FONT}`;
      ctx.fillText('type letters from the tray — ENTER scores the word', cx, y + 37);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 44px ${FONT}`;
      ctx.fillText(word, cx, y + 38);
    }
    if (state.message !== null && state.time < state.message.until) {
      ctx.fillStyle = state.message.kind === 'bad' ? PALETTE.red : PALETTE.green;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(state.message.text, cx, y + 104);
    } else if (state.hintWord !== '' && state.time < state.hintUntil) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(`HINT: ${state.hintWord} — type it before the rain moves on`, cx, y + 104);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 18px ${FONT}`;
      ctx.fillText('ENTER score · BKSP undo · SPACE hint · ESC pause', cx, y + 104);
    }
    ctx.restore();
  }

  function drawParticles(state) {
    ctx.save();
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.font = `800 ${f.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawBanner(state) {
    if (state.banner === null || state.time > state.banner.until) return;
    const remain = state.banner.until - state.time;
    const alpha = Math.min(1, remain / 0.5, (2 - remain) / 0.3 + 0.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(state.banner.text, FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 22px ${FONT}`;
    ctx.fillText(state.banner.sub, FIELD.width / 2, 372);
    ctx.restore();
  }

  function drawTitle(state, info) {
    drawBackground(state.time);
    drawTray(state, state.time);
    drawFalling(state);
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,24,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 96px ${FONT}`;
    ctx.fillText('LEXIFALL', FIELD.width / 2, 118);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText('Catch the rain. Spell the storm.', FIELD.width / 2, 162);
    // How-to panel.
    const px = 250;
    const py = 196;
    const pw = 780;
    const ph = 236;
    rr(ctx, px, py, pw, ph, 18);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 22px ${FONT}`;
    const lines = [
      '1 · Letters rain into the tray — type or click them to claim tiles.',
      '2 · ENTER scores a real word (3+ letters). Longer and rarer pays more.',
      '3 · Chain words before the combo timer runs out. Fill the tray and you flood.',
      'The twist: every word you score seeds the next word’s letters into the storm.',
    ];
    lines.forEach((line, i) => {
      ctx.fillStyle = i === 3 ? PALETTE.gold : PALETTE.text;
      ctx.fillText(line, px + 30, py + 44 + i * 38);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('Type or click tiles · ENTER scores · BKSP undo · SPACE hint · ESC pause', px + 30, py + 44 + 4 * 38);
    // Mode buttons.
    drawButton('daily', FIELD.width / 2 - 290, 462, 270, 66, 'DAILY', info.dateLabel, false);
    drawButton('endless', FIELD.width / 2 + 20, 462, 270, 66, 'ENDLESS', 'random storm', false);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 20px ${FONT}`;
    ctx.textAlign = 'center';
    const bestLine = info.bestDaily > 0 || info.bestEndless > 0
      ? `DAILY BEST ${info.bestDaily}   ·   ENDLESS BEST ${info.bestEndless}`
      : 'No scores yet — be the first to survive the storm.';
    ctx.fillText(bestLine, FIELD.width / 2, 566);
    ctx.fillText('Press ENTER for today’s daily, or click a mode.', FIELD.width / 2, 598);
    ctx.restore();
  }

  function drawOver(state, info) {
    drawBackground(state.time);
    drawTray(state, state.time);
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('FLOODED!', FIELD.width / 2, 130);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText('The tray overflowed. The storm wins this round.', FIELD.width / 2, 176);
    if (info.newBest) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 28px ${FONT}`;
      ctx.fillText('★ NEW BEST! ★', FIELD.width / 2, 222);
    }
    const rows = [
      ['SCORE', String(state.score)],
      ['WORDS', String(state.wordsCleared)],
      ['BEST COMBO', `x${state.bestCombo}`],
      ['LONGEST WORD', state.longestWord === '' ? '—' : state.longestWord],
      ['LEVEL REACHED', String(state.level)],
    ];
    ctx.font = `400 26px ${FONT}`;
    rows.forEach(([label, value], i) => {
      const y = 268 + i * 42;
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, FIELD.width / 2 - 20, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(value, FIELD.width / 2 + 20, y);
    });
    drawButton('again', FIELD.width / 2 - 290, 500, 270, 66, 'PLAY AGAIN', info.mode === 'daily' ? 'same storm' : 'new storm', true);
    drawButton('title', FIELD.width / 2 + 20, 500, 270, 66, 'TITLE', 'change mode', false);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,24,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.font = `400 24px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press ESC or click anywhere to resume.', FIELD.width / 2, 380);
    ctx.restore();
  }

  function draw(state, screen, info) {
    buttons = [];
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, info);
      return;
    }
    drawBackground(state.time);
    drawTray(state, state.time);
    drawFalling(state);
    drawParticles(state);
    drawWordBar(state);
    drawHud(state, info);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, info);
  }

  function hitButton(cssX, cssY) {
    const p = cssToLogical(cssX, cssY);
    for (let i = buttons.length - 1; i >= 0; i -= 1) {
      const b = buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b.id;
    }
    return null;
  }

  return { draw, cssToLogical, hitButton };
}
