// Lanternfall engine: the state machine, the rules, the score. No DOM, no audio,
// no canvas — the browser shell (main.js) owns those and feeds this plain input.
import { ARENA, BULLET, ENEMY, PLAYER, SCORING } from './config.js';
import { buildWave } from './waves.js';
import {
  circlesCollide,
  clampToArena,
  createBullet,
  createEmber,
  createEnemy,
  createPlayer,
  createSpark,
  updateBullet,
  updateEmber,
  updateEnemy,
  updateSpark,
} from './entities.js';

const STEP_MAX = 1 / 30;

export class Game {
  constructor(rng) {
    this.rng = rng;
    this.state = 'title';
    this.score = 0;
    this.best = 0;
    this.finalScore = 0;
    this.wave = 1;
    this.lives = PLAYER.lives;
    this.combo = 0;
    this.player = createPlayer();
    this.enemies = [];
    this.bullets = [];
    this.embers = [];
    this.sparks = [];
    this.spawnQueue = [];
    this.spawnElapsed = 0;
    this.events = [];
    this.waveBanner = 0;
    this.time = 0;
  }

  /** Start a fresh run from the title screen. */
  start() {
    this.state = 'playing';
    this.score = 0;
    this.finalScore = 0;
    this.wave = 1;
    this.lives = PLAYER.lives;
    this.combo = 0;
    this.player = createPlayer();
    this.enemies = [];
    this.bullets = [];
    this.embers = [];
    this.sparks = [];
    this.spawnQueue = buildWave(1, this.rng);
    this.spawnElapsed = 0;
    this.events = [];
    this.waveBanner = 2.2;
    this.time = 0;
  }

  togglePause() {
    if (this.state === 'playing') this.state = 'paused';
    else if (this.state === 'paused') this.state = 'playing';
  }

  /** The score multiplier: +1 every 8 straight kills, capped at x5. */
  multiplier() {
    return 1 + Math.min(SCORING.maxMultiplier - 1, Math.floor(this.combo / SCORING.comboPerMultiplier));
  }

  /** Test helper: drop an enemy into the field and hand it back. */
  spawnTestEnemy(type) {
    const enemy = createEnemy(type, this.rng);
    this.enemies.push(enemy);
    return enemy;
  }

  /** Score a kill: points, combo, embers, and a splitter's two minis. */
  killEnemy(enemy) {
    const index = this.enemies.indexOf(enemy);
    if (index !== -1) this.enemies.splice(index, 1);
    this.combo += 1;
    this.score += ENEMY[enemy.type].score * this.multiplier();
    this.events.push({ type: 'kill', x: enemy.x, y: enemy.y, kind: enemy.type });
    this.sparks.push(...createSpark(enemy.x, enemy.y, '#ffb347', this.rng, enemy.type === 'bulwark' ? 16 : 9));
    for (let i = 0; i < ENEMY[enemy.type].embers; i++) {
      this.embers.push(createEmber(enemy.x, enemy.y, this.rng));
    }
    if (enemy.type === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const mini = createEnemy('mini', this.rng);
        mini.x = enemy.x + (i === 0 ? -14 : 14);
        mini.y = enemy.y;
        this.enemies.push(mini);
      }
    }
  }

  /** One frame of play. Large steps are split so physics stays stable. */
  step(dt, input) {
    this.events = [];
    if (this.state !== 'playing') return;
    let remaining = dt;
    while (remaining > 0) {
      const h = Math.min(remaining, STEP_MAX);
      this.stepInner(h, input);
      remaining -= h;
      if (this.state !== 'playing') break;
    }
  }

  stepInner(dt, input) {
    this.time += dt;
    const player = this.player;
    if (this.waveBanner > 0) this.waveBanner -= dt;

    // Aim follows the mouse; movement follows WASD / arrows.
    player.aim = Math.atan2(input.aimY - player.y, input.aimX - player.x);
    let mx = input.moveX;
    let my = input.moveY;
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.fireTimer > 0) player.fireTimer = Math.max(0, player.fireTimer - dt);

    // Dash: a burst in the move direction (or the aim, standing still), with
    // brief invulnerability — the escape tool when the wisps close in.
    if (input.dash && player.dashCooldown <= 0 && player.dashTime <= 0) {
      player.dashTime = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      const dx = mag > 0.1 ? mx : Math.cos(player.aim);
      const dy = mag > 0.1 ? my : Math.sin(player.aim);
      player.vx = dx * PLAYER.dashSpeed;
      player.vy = dy * PLAYER.dashSpeed;
      this.sparks.push(...createSpark(player.x, player.y, '#7fe7ff', this.rng, 6));
      this.events.push({ type: 'dash' });
    }
    if (player.dashTime > 0) {
      player.dashTime = Math.max(0, player.dashTime - dt);
    } else {
      player.vx += mx * PLAYER.accel * dt;
      player.vy += my * PLAYER.accel * dt;
      const drag = Math.max(0, 1 - 6 * dt);
      player.vx *= drag;
      player.vy *= drag;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.speed) {
        player.vx = (player.vx / speed) * PLAYER.speed;
        player.vy = (player.vy / speed) * PLAYER.speed;
      }
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToArena(player, player.r + 2);
    if (player.dashTime > 0) {
      this.sparks.push(...createSpark(player.x, player.y, '#7fe7ff', this.rng, 1));
    }

    // Fire a light bolt toward the mouse, at most one per fire interval.
    if (input.firing && player.fireTimer <= 0) {
      player.fireTimer = PLAYER.fireInterval;
      this.bullets.push(createBullet(player.x, player.y, input.aimX, input.aimY));
      this.events.push({ type: 'shoot' });
    }

    // Spawn the wave's queue on its schedule.
    this.spawnElapsed += dt;
    while (this.spawnQueue.length > 0 && this.spawnElapsed >= this.spawnQueue[0].delay) {
      const next = this.spawnQueue.shift();
      this.enemies.push(createEnemy(next.type, this.rng));
    }

    for (const enemy of this.enemies) updateEnemy(enemy, dt, player);
    for (const bullet of this.bullets) updateBullet(bullet, dt);
    for (const ember of this.embers) updateEmber(ember, dt, player);
    for (const spark of this.sparks) updateSpark(spark, dt);
    this.bullets = this.bullets.filter(
      (b) => b.life > 0 && b.x > -40 && b.x < ARENA.w + 40 && b.y > -40 && b.y < ARENA.h + 40,
    );
    this.embers = this.embers.filter((e) => e.life > 0);
    this.sparks = this.sparks.filter((s) => s.life > 0);

    // Bolts vs enemies.
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const bullet = this.bullets[bi];
      let spent = false;
      for (const enemy of [...this.enemies]) {
        if (!circlesCollide(bullet, enemy)) continue;
        spent = true;
        enemy.hp -= 1;
        enemy.flash = 0.12;
        this.sparks.push(...createSpark(bullet.x, bullet.y, '#ffe9a8', this.rng, 4));
        this.events.push({ type: 'hit', x: bullet.x, y: bullet.y });
        if (enemy.hp <= 0) this.killEnemy(enemy);
        break;
      }
      if (spent) this.bullets.splice(bi, 1);
    }

    // Embers vs the player: the risk-reward heart of the score.
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const ember = this.embers[i];
      if (circlesCollide(player, { x: ember.x, y: ember.y, r: ember.r + 4 })) {
        this.embers.splice(i, 1);
        this.score += SCORING.ember * this.multiplier();
        this.events.push({ type: 'pickup', x: ember.x, y: ember.y });
      }
    }

    // Enemies vs the player: a touch costs a life and the whole combo.
    if (player.invulnerable <= 0 && player.dashTime <= 0) {
      for (const enemy of this.enemies) {
        if (!circlesCollide(player, enemy)) continue;
        this.lives -= 1;
        this.combo = 0;
        player.invulnerable = PLAYER.invulnerableTime;
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const d = Math.hypot(dx, dy) || 1;
        player.vx = (dx / d) * 420;
        player.vy = (dy / d) * 420;
        this.sparks.push(...createSpark(player.x, player.y, '#ff5d73', this.rng, 14));
        this.events.push({ type: 'hurt', x: player.x, y: player.y });
        if (this.lives <= 0) {
          this.state = 'over';
          this.finalScore = this.score;
          this.best = Math.max(this.best, this.score);
          this.events.push({ type: 'gameover', score: this.score });
        }
        break;
      }
    }

    // Wave cleared: bonus, banner, and the next wave's queue.
    if (this.state === 'playing' && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.score += SCORING.waveBonus * this.wave;
      this.wave += 1;
      this.spawnQueue = buildWave(this.wave, this.rng);
      this.spawnElapsed = 0;
      this.waveBanner = 2.2;
      this.events.push({ type: 'waveclear', wave: this.wave });
    }
  }
}
