// Keyboard + mouse input, read once per frame into a plain object the engine eats.
import { ARENA } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = ARENA.w / 2;
    this.mouseY = ARENA.h / 2;
    this.firing = false;
    this.dashQueued = false;
    this.onKey = null;
    this.onClick = null;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(event.key.toLowerCase());
      if (event.key === ' ' || event.code === 'Space') this.dashQueued = true;
      if (this.onKey) this.onKey(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.firing = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * ARENA.w;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * ARENA.h;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      this.firing = true;
      if (this.onClick) this.onClick();
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.firing = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** The engine's input for this frame; consumes the queued dash. */
  read() {
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    const up = this.keys.has('w') || this.keys.has('arrowup');
    const down = this.keys.has('s') || this.keys.has('arrowdown');
    const dash = this.dashQueued;
    this.dashQueued = false;
    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      moveY: (down ? 1 : 0) - (up ? 1 : 0),
      aimX: this.mouseX,
      aimY: this.mouseY,
      firing: this.firing,
      dash,
    };
  }
}
