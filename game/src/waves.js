// Wave composition: what spawns, and when, for wave `n` (1-based).
// Wave 1 is wisps only so the rule is learned in seconds; darters join at 2,
// splitters at 3, bulwarks at 4, and the mix keeps shifting toward the fast
// and the tough as the waves climb.
import { WAVES } from './config.js';
import { shuffle } from './random.js';

export function waveEnemyCount(n) {
  return WAVES.baseCount + WAVES.perWave * n;
}

function mixForWave(n) {
  const mix = ['wisp'];
  if (n >= 2) mix.push('darter');
  if (n >= 3) mix.push('splitter');
  if (n >= 4) mix.push('bulwark');
  return mix;
}

/**
 * The spawn queue for wave `n`: a list of { type, delay } in firing order.
 * Weights tilt toward tougher types as `n` grows, and the first few spawns
 * are always wisps so a wave never opens with a surprise.
 */
export function buildWave(n, rng) {
  const count = waveEnemyCount(n);
  const mix = mixForWave(n);
  const types = [];
  for (let i = 0; i < count; i++) {
    let type = 'wisp';
    const roll = rng();
    if (n >= 4 && roll < 0.12) type = 'bulwark';
    else if (n >= 3 && roll < 0.3) type = 'splitter';
    else if (n >= 2 && roll < 0.52) type = 'darter';
    else if (!mix.includes(type)) type = 'wisp';
    types.push(type);
  }
  // Open gently: the first three spawns are always wisps.
  for (let i = 0; i < Math.min(3, types.length); i++) types[i] = 'wisp';
  shuffle(rng, types.slice(3)).forEach((t, i) => {
    types[i + 3] = t;
  });
  const interval = Math.max(
    WAVES.spawnIntervalMin,
    WAVES.spawnInterval - WAVES.intervalShrinkPerWave * (n - 1),
  );
  return types.map((type, i) => ({ type, delay: 0.4 + i * interval }));
}
