// Lanternfall tuning: every number the game balances on lives here, in one place.
export const ARENA = { w: 960, h: 600 };

export const PLAYER = {
  r: 14,
  speed: 265,
  lives: 3,
  fireInterval: 0.16,
  bulletSpeed: 660,
  dashSpeed: 760,
  dashTime: 0.14,
  dashCooldown: 1.15,
  invulnerableTime: 1.6,
  accel: 2400,
};

export const BULLET = { r: 4, life: 0.85 };

export const ENEMY = {
  wisp: { hp: 1, speed: 68, r: 13, score: 10, embers: 1 },
  darter: { hp: 1, speed: 158, r: 11, score: 15, embers: 1 },
  splitter: { hp: 2, speed: 44, r: 18, score: 20, embers: 2 },
  mini: { hp: 1, speed: 98, r: 8, score: 5, embers: 0 },
  bulwark: { hp: 4, speed: 30, r: 24, score: 30, embers: 3 },
};

export const SCORING = {
  ember: 10,
  emberLife: 6,
  emberMagnet: 110,
  emberMagnetSpeed: 150,
  waveBonus: 25,
  comboPerMultiplier: 8,
  maxMultiplier: 5,
};

export const WAVES = {
  baseCount: 6,
  perWave: 3,
  spawnInterval: 0.75,
  spawnIntervalMin: 0.3,
  intervalShrinkPerWave: 0.05,
};
