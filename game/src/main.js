// Lanternfall bootstrap: canvas, loop, screens, and the ?shot= staging hook.
// The game itself lives in engine.js; this file only wires it to the browser.
import { Game } from './engine.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { mulberry32 } from './random.js';
import { autopilotInput, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;

const game = new Game(mulberry32(seed));
const demo = new Game(mulberry32(seed + 1000));
// A read-only handle for smoke tests and debugging; the game never reads it.
window.__lanternfall = game;
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new SoundEngine();

let best = 0;
let lastTime = performance.now();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Start a fresh run from the title or the game-over screen. */
function startRun() {
  sound.ensure();
  game.start();
  announce(`Wave 1. Score 0. Three lives.`);
}

input.onKey = (key) => {
  if (key === 'enter' && (game.state === 'title' || game.state === 'over')) {
    startRun();
    return;
  }
  if (key === 'r' && game.state === 'over') {
    startRun();
    return;
  }
  if (key === 'p' && (game.state === 'playing' || game.state === 'paused')) {
    game.togglePause();
    announce(game.state === 'paused' ? 'Paused.' : 'Playing.');
    return;
  }
  if (key === 'm') {
    const muted = sound.toggleMute();
    announce(muted ? 'Muted.' : 'Sound on.');
  }
};

input.onClick = () => {
  if (game.state === 'title' || game.state === 'over') startRun();
};

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (game.state === 'title') {
    // The title screen plays behind a live demo game, so the keeper and the
    // wisps are already moving when the player arrives.
    demo.step(dt, autopilotInput(demo));
    if (demo.state !== 'playing') demo.start();
    renderer.drawTitleScreen(demo, { muted: sound.muted, best });
  } else {
    if (game.state === 'playing') {
      game.step(dt, input.read());
      for (const event of game.events) sound.playEvent(event);
      sound.musicTick(dt);
      if (game.state === 'over') {
        best = Math.max(best, game.finalScore);
        announce(`Game over. Final score ${game.finalScore}. Wave ${game.wave}.`);
      }
    }
    renderer.draw(game, { muted: sound.muted, best });
  }
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  // Screenshot staging: play the scene forward synchronously, draw one frame,
  // and tell the screenshot driver the frame is ready. No sound, no loop.
  stageShot(shot, game, demo);
  best = Math.max(best, game.finalScore, game.score);
  if (shot === 'start') renderer.drawTitleScreen(demo, { muted: false, best });
  else renderer.draw(game, { muted: false, best });
  document.title = `Lanternfall — shot ${shot}`;
  window.__shotReady = true;
} else {
  demo.start();
  requestAnimationFrame(frame);
}
