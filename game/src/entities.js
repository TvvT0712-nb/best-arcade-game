// Entities: the things that move on the field — enemies, bolts, embers, sparks.
// Pure data plus small update steps; nothing here touches the DOM or audio.
import { ARENA, BULLET, ENEMY, PLAYER, SCORING } from './config.js';
import { range } from './random.js';

export function circlesCollide(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.r + b.r;
  return dx * dx + dy * dy < r * r;
}

export function clampToArena(e, margin = 0) {
  e.x = Math.max(margin, Math.min(ARENA.w - margin, e.x));
  e.y = Math.max(margin, Math.min(ARENA.h - margin, e.y));
}

/** A fresh player in the middle of the arena. */
export function createPlayer() {
  return {
    x: ARENA.w / 2,
    y: ARENA.h / 2,
    vx: 0,
    vy: 0,
    r: PLAYER.r,
    aim: 0,
    fireTimer: 0,
    dashTime: 0,
    dashCooldown: 0,
    invulnerable: 0,
  };
}

/** Spawn an enemy of `type` on a random arena edge. */
export function createEnemy(type, rng) {
  const spec = ENEMY[type];
  const side = Math.floor(rng() * 4);
  let x;
  let y;
  if (side === 0) {
    x = range(rng, 20, ARENA.w - 20);
    y = -spec.r;
  } else if (side === 1) {
    x = ARENA.w + spec.r;
    y = range(rng, 20, ARENA.h - 20);
  } else if (side === 2) {
    x = range(rng, 20, ARENA.w - 20);
    y = ARENA.h + spec.r;
  } else {
    x = -spec.r;
    y = range(rng, 20, ARENA.h - 20);
  }
  return {
    type,
    x,
    y,
    r: spec.r,
    hp: spec.hp,
    maxHp: spec.hp,
    speed: spec.speed * range(rng, 0.9, 1.1),
    wobblePhase: range(rng, 0, Math.PI * 2),
    wobbleAmp: type === 'darter' ? range(rng, 60, 110) : range(rng, 8, 26),
    wobbleFreq: type === 'darter' ? range(rng, 3.2, 4.6) : range(rng, 0.8, 1.6),
    flash: 0,
    age: 0,
  };
}

/** Steer an enemy toward the player, with its own sideways wobble. */
export function updateEnemy(enemy, dt, player) {
  enemy.age += dt;
  if (enemy.flash > 0) enemy.flash -= dt;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const d = Math.hypot(dx, dy) || 1;
  const wobble = Math.sin(enemy.age * enemy.wobbleFreq + enemy.wobblePhase) * enemy.wobbleAmp;
  // Perpendicular drift gives darters their zigzag and wisps their sway.
  const px = -dy / d;
  const py = dx / d;
  enemy.x += (dx / d) * enemy.speed * dt + px * wobble * dt;
  enemy.y += (dy / d) * enemy.speed * dt + py * wobble * dt;
}

/** A light bolt fired from (x, y) toward (tx, ty). */
export function createBullet(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy) || 1;
  return {
    x,
    y,
    vx: (dx / d) * PLAYER.bulletSpeed,
    vy: (dy / d) * PLAYER.bulletSpeed,
    r: BULLET.r,
    life: BULLET.life,
  };
}

export function updateBullet(bullet, dt) {
  bullet.x += bullet.vx * dt;
  bullet.y += bullet.vy * dt;
  bullet.life -= dt;
}

/** A golden ember dropped by a kill: score, if the player risks reaching it. */
export function createEmber(x, y, rng) {
  return {
    x: x + range(rng, -8, 8),
    y: y + range(rng, -8, 8),
    r: 7,
    age: 0,
    life: SCORING.emberLife,
    bob: range(rng, 0, Math.PI * 2),
  };
}

/** An ember ages, and drifts toward a close player like a moth to light. */
export function updateEmber(ember, dt, player) {
  ember.age += dt;
  ember.life -= dt;
  ember.bob += dt * 3;
  const dx = player.x - ember.x;
  const dy = player.y - ember.y;
  const d = Math.hypot(dx, dy);
  if (d < SCORING.emberMagnet && d > 1) {
    ember.x += (dx / d) * SCORING.emberMagnetSpeed * dt;
    ember.y += (dy / d) * SCORING.emberMagnetSpeed * dt;
  }
}

/** A short-lived spark for hits, deaths and dash trails. */
export function createSpark(x, y, color, rng, count = 8) {
  const sparks = [];
  for (let i = 0; i < count; i++) {
    const angle = range(rng, 0, Math.PI * 2);
    const speed = range(rng, 40, 190);
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: range(rng, 1.5, 3.5),
      color,
      life: range(rng, 0.25, 0.6),
      maxLife: 0.6,
    });
  }
  return sparks;
}

export function updateSpark(spark, dt) {
  spark.x += spark.vx * dt;
  spark.y += spark.vy * dt;
  spark.vx *= 1 - 2.4 * dt;
  spark.vy *= 1 - 2.4 * dt;
  spark.life -= dt;
}
