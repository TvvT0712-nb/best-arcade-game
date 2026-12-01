// Screenshot staging: play the real rules forward from a fresh game for a fixed
// number of steps, steered by a simple autopilot (shoot the nearest wisp, keep
// clear of the closest threat, chase embers when it is safe), so each frame is
// what a short game really looks like — and the same seed always gives the
// same frame. The 'end' scene steers badly on purpose, so the keeper is
// caught out and the game-over screen is real.
import { ARENA } from './config.js';

const STEP = 1 / 30;
const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const END_PLAY_SECONDS = 18;
const END_LIMIT_SECONDS = 120;

/** The nearest enemy to the player, or null when the field is empty. */
function nearestEnemy(game) {
  let best = null;
  let bestD = Infinity;
  for (const enemy of game.enemies) {
    const d = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
    if (d < bestD) {
      bestD = d;
      best = enemy;
    }
  }
  return { enemy: best, dist: bestD };
}

/** The nearest ember to the player, or null when there is none. */
function nearestEmber(game) {
  let best = null;
  let bestD = Infinity;
  for (const ember of game.embers) {
    const d = Math.hypot(ember.x - game.player.x, ember.y - game.player.y);
    if (d < bestD) {
      bestD = d;
      best = ember;
    }
  }
  return { ember: best, dist: bestD };
}

/** One autopilot frame: move, aim, fire, dash. */
export function autopilotInput(game) {
  const player = game.player;
  const { enemy, dist } = nearestEnemy(game);
  const input = { moveX: 0, moveY: 0, aimX: ARENA.w / 2, aimY: ARENA.h / 2, firing: false, dash: false };
  if (!enemy) return input;
  // Human-like aim: the pilot leads the target but its hand shakes, so some
  // bolts miss and the field stays busy — a perfect aim would empty it.
  input.aimX = enemy.x + (game.rng() - 0.5) * 70;
  input.aimY = enemy.y + (game.rng() - 0.5) * 70;
  // Short range only: the pilot lets the field fill before it opens fire.
  input.firing = dist < 300;
  let tx = enemy.x;
  let ty = enemy.y;
  if (dist < 130) {
    // Too close: back away from the threat.
    tx = player.x - (enemy.x - player.x);
    ty = player.y - (enemy.y - player.y);
    if (dist < 70 && player.dashCooldown <= 0) input.dash = true;
  } else if (dist > 330) {
    // Too far to shoot well: close in.
    tx = enemy.x;
    ty = enemy.y;
  } else {
    // In range: drift toward the nearest ember instead.
    const { ember, dist: emberDist } = nearestEmber(game);
    if (ember && emberDist < 260) {
      tx = ember.x;
      ty = ember.y;
    } else {
      tx = player.x;
      ty = player.y;
    }
  }
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 12) {
    input.moveX = dx / d;
    input.moveY = dy / d;
  }
  // Keep the keeper near the middle: hug an edge and the wisps surround you.
  if (player.x < 100 || player.x > ARENA.w - 100 || player.y < 100 || player.y > ARENA.h - 100) {
    const cx = ARENA.w / 2 - player.x;
    const cy = ARENA.h / 2 - player.y;
    const cd = Math.hypot(cx, cy) || 1;
    input.moveX = (input.moveX + cx / cd) / 2;
    input.moveY = (input.moveY + cy / cd) / 2;
  }
  return input;
}

/** A bad pilot for the game-over scene: stands still and never shoots. */
function idleInput() {
  return { moveX: 0, moveY: 0, aimX: ARENA.w / 2, aimY: ARENA.h / 2, firing: false, dash: false };
}

/**
 * Stage the named scene on `game` (and `demo` for the title backdrop).
 * Returns the scene name that was staged.
 */
export function stageShot(name, game, demo) {
  if (name === 'play') {
    game.start();
    for (let i = 0; i < PLAY_SECONDS / STEP; i++) {
      game.step(STEP, autopilotInput(game));
      if (game.state !== 'playing') break;
    }
    return 'play';
  }
  if (name === 'end') {
    // Play well first, so the final score is real, then stop playing: the
    // wisps close in and the game-over screen is a genuine end, not a 0.
    game.start();
    for (let i = 0; i < END_PLAY_SECONDS / STEP; i++) {
      game.step(STEP, autopilotInput(game));
      if (game.state !== 'playing') break;
    }
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i++) {
      game.step(STEP, idleInput());
      if (game.state === 'over') break;
    }
    return 'end';
  }
  demo.start();
  for (let i = 0; i < START_SECONDS / STEP; i++) {
    demo.step(STEP, autopilotInput(demo));
    if (demo.state !== 'playing') demo.start();
  }
  return 'start';
}
