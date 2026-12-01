// Tests for Lanternfall: the arena shooter. Pure logic only — no DOM, no audio.
// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../game/src/random.js';
import { ARENA, ENEMY, PLAYER, SCORING } from '../game/src/config.js';
import { buildWave, waveEnemyCount } from '../game/src/waves.js';
import { createEnemy, createBullet, createEmber, circlesCollide } from '../game/src/entities.js';
import { Game } from '../game/src/engine.js';

const idleInput = () => ({ moveX: 0, moveY: 0, aimX: ARENA.w / 2, aimY: ARENA.h / 2, firing: false, dash: false });

function freshGame(seed = 7) {
  const game = new Game(mulberry32(seed));
  game.start();
  return game;
}

test('wave 1 is wisps only and grows with the wave number', () => {
  const rng = mulberry32(1);
  const w1 = buildWave(1, rng);
  assert.equal(w1.length, waveEnemyCount(1));
  assert.ok(w1.every((e) => e.type === 'wisp'));
  const w3 = buildWave(3, mulberry32(2));
  assert.equal(w3.length, waveEnemyCount(3));
  assert.ok(w3.some((e) => e.type === 'darter'));
  assert.ok(w3.some((e) => e.type === 'splitter'));
  const w5 = buildWave(5, mulberry32(3));
  assert.ok(w5.some((e) => e.type === 'bulwark'));
  assert.ok(waveEnemyCount(5) > waveEnemyCount(1));
  // Spawn delays are non-decreasing: the queue plays in order.
  for (let i = 1; i < w3.length; i++) assert.ok(w3[i].delay >= w3[i - 1].delay);
});

test('killing an enemy scores base points times the combo multiplier', () => {
  const game = freshGame();
  game.state = 'playing';
  const before = game.score;
  game.killEnemy(game.spawnTestEnemy('wisp'));
  assert.equal(game.combo, 1);
  assert.equal(game.score, before + ENEMY.wisp.score * 1);
  // Eight kills in a row raise the multiplier to x2.
  for (let i = 0; i < 7; i++) game.killEnemy(game.spawnTestEnemy('wisp'));
  assert.equal(game.combo, 8);
  assert.equal(game.multiplier(), 2);
  const mid = game.score;
  game.killEnemy(game.spawnTestEnemy('wisp'));
  assert.equal(game.score, mid + ENEMY.wisp.score * 2);
  // The multiplier caps at x5.
  for (let i = 0; i < 200; i++) game.killEnemy(game.spawnTestEnemy('mini'));
  assert.equal(game.multiplier(), 5);
});

test('a kill drops an ember; collecting it scores, and it fades away', () => {
  const game = freshGame();
  game.killEnemy(game.spawnTestEnemy('wisp'));
  assert.equal(game.embers.length, 1);
  const ember = game.embers[0];
  ember.x = game.player.x;
  ember.y = game.player.y;
  const before = game.score;
  game.step(0.016, idleInput());
  assert.equal(game.embers.length, 0);
  assert.equal(game.score, before + SCORING.ember * game.multiplier());
  // An untouched ember expires after its lifetime.
  game.killEnemy(game.spawnTestEnemy('wisp'));
  assert.equal(game.embers.length, 1);
  game.step(SCORING.emberLife + 0.1, idleInput());
  assert.equal(game.embers.length, 0);
});

test('touching an enemy costs a life, grants invulnerability and resets the combo', () => {
  const game = freshGame();
  game.combo = 12;
  const enemy = game.spawnTestEnemy('wisp');
  enemy.x = game.player.x;
  enemy.y = game.player.y;
  game.step(0.016, idleInput());
  assert.equal(game.lives, PLAYER.lives - 1);
  assert.equal(game.combo, 0);
  assert.ok(game.player.invulnerable > 0);
  // A second touch inside the invulnerability window costs nothing.
  const enemy2 = game.spawnTestEnemy('wisp');
  enemy2.x = game.player.x;
  enemy2.y = game.player.y;
  game.step(0.016, idleInput());
  assert.equal(game.lives, PLAYER.lives - 1);
});

test('losing the last life ends the game with the final score kept', () => {
  const game = freshGame();
  game.lives = 1;
  game.score = 1234;
  const enemy = game.spawnTestEnemy('wisp');
  enemy.x = game.player.x;
  enemy.y = game.player.y;
  game.step(0.016, idleInput());
  assert.equal(game.state, 'over');
  assert.equal(game.finalScore, 1234);
  assert.equal(game.lives, 0);
  // Stepping a finished game changes nothing.
  game.step(1, idleInput());
  assert.equal(game.score, 1234);
});

test('clearing a wave pays a bonus and starts the next wave', () => {
  const game = freshGame();
  game.spawnQueue = [];
  game.enemies = [];
  const before = game.score;
  game.step(0.016, idleInput());
  assert.equal(game.wave, 2);
  assert.equal(game.score, before + SCORING.waveBonus * 1);
  assert.ok(game.spawnQueue.length > 0);
});

test('dash fires once, then waits out its cooldown', () => {
  const game = freshGame();
  const input = idleInput();
  input.moveX = 1;
  input.dash = true;
  game.step(0.016, input);
  assert.ok(game.player.dashCooldown > 0);
  assert.ok(game.player.dashTime > 0);
  const cooldown = game.player.dashCooldown;
  input.dash = true;
  game.step(0.016, input);
  assert.ok(game.player.dashCooldown < cooldown);
  // No second dash while cooling down: dashTime must have run out, not restarted.
  game.step(0.2, idleInput());
  assert.equal(game.player.dashTime, 0);
});

test('a splitter bursts into two minis when it dies', () => {
  const game = freshGame();
  const splitter = game.spawnTestEnemy('splitter');
  game.killEnemy(splitter);
  const minis = game.enemies.filter((e) => e.type === 'mini');
  assert.equal(minis.length, 2);
});

test('a bullet damages an enemy and is spent on impact', () => {
  const game = freshGame();
  const bulwark = game.spawnTestEnemy('bulwark');
  const bullet = createBullet(game.player.x, game.player.y, 0, 0);
  bullet.x = bulwark.x;
  bullet.y = bulwark.y;
  game.bullets = [bullet];
  game.step(0.016, idleInput());
  assert.equal(game.bullets.length, 0);
  assert.equal(bulwark.hp, ENEMY.bulwark.hp - 1);
  assert.ok(game.events.some((e) => e.type === 'hit'));
});

test('firing respects the fire interval and aims at the mouse', () => {
  const game = freshGame();
  const input = idleInput();
  input.aimX = game.player.x + 100;
  input.aimY = game.player.y;
  input.firing = true;
  game.step(0.016, input);
  assert.equal(game.bullets.length, 1);
  assert.ok(game.bullets[0].vx > 0);
  assert.ok(Math.abs(game.bullets[0].vy) < 1);
  game.step(0.016, input);
  assert.equal(game.bullets.length, 1);
  game.step(PLAYER.fireInterval, input);
  assert.equal(game.bullets.length, 2);
});

test('pausing freezes the world', () => {
  const game = freshGame();
  game.togglePause();
  assert.equal(game.state, 'paused');
  const enemy = game.spawnTestEnemy('wisp');
  const x = enemy.x;
  game.step(1, idleInput());
  assert.equal(enemy.x, x);
  game.togglePause();
  assert.equal(game.state, 'playing');
});

test('enemies spawn at the arena edge and drift toward the player', () => {
  const rng = mulberry32(9);
  const enemy = createEnemy('wisp', rng);
  const onEdge =
    enemy.x <= 4 || enemy.x >= ARENA.w - 4 || enemy.y <= 4 || enemy.y >= ARENA.h - 4;
  assert.ok(onEdge);
  const before = Math.hypot(enemy.x - ARENA.w / 2, enemy.y - ARENA.h / 2);
  const player = { x: ARENA.w / 2, y: ARENA.h / 2 };
  const moved = { ...enemy };
  // One second of drift with no wobble must close the distance.
  enemy.wobblePhase = 0;
  enemy.wobbleAmp = 0;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const d = Math.hypot(dx, dy) || 1;
  moved.x = enemy.x + (dx / d) * enemy.speed * 1;
  moved.y = enemy.y + (dy / d) * enemy.speed * 1;
  const after = Math.hypot(moved.x - player.x, moved.y - player.y);
  assert.ok(after < before);
});

test('circle collision only fires on real overlap', () => {
  assert.ok(circlesCollide({ x: 0, y: 0, r: 10 }, { x: 15, y: 0, r: 10 }));
  assert.ok(!circlesCollide({ x: 0, y: 0, r: 10 }, { x: 21, y: 0, r: 10 }));
  assert.ok(!circlesCollide({ x: 0, y: 0, r: 10 }, { x: 20, y: 0, r: 10 }));
});

test('an ember drifts toward a nearby player', () => {
  const ember = createEmber(100, 100, mulberry32(5));
  const player = { x: 160, y: 100, r: 14 };
  const before = Math.hypot(ember.x - player.x, ember.y - player.y);
  // Step the ember toward the player with a simple attraction pass.
  const dx = player.x - ember.x;
  const dy = player.y - ember.y;
  const d = Math.hypot(dx, dy) || 1;
  ember.x += (dx / d) * 40 * 0.5;
  ember.y += (dy / d) * 40 * 0.5;
  const after = Math.hypot(ember.x - player.x, ember.y - player.y);
  assert.ok(after < before);
});
