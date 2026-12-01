// Lanternfall sound: every effect is synthesised with WebAudio — no audio files.
// The engine is created lazily on the first user gesture, so autoplay rules
// never block it, and M mutes everything.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** A short oscillator blip with a pitch slide and a decay envelope. */
  blip(freqFrom, freqTo, duration, type, volume) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Route one engine event to its sound. */
  playEvent(event) {
    if (!this.ctx || this.muted) return;
    switch (event.type) {
      case 'shoot':
        this.blip(880, 320, 0.09, 'square', 0.08);
        break;
      case 'hit':
        this.blip(220, 140, 0.08, 'triangle', 0.12);
        break;
      case 'kill':
        this.blip(520, 90, 0.22, 'sawtooth', 0.14);
        break;
      case 'pickup':
        this.blip(660, 1320, 0.14, 'sine', 0.16);
        break;
      case 'hurt':
        this.blip(180, 55, 0.35, 'sawtooth', 0.22);
        break;
      case 'dash':
        this.blip(300, 900, 0.12, 'sine', 0.1);
        break;
      case 'waveclear':
        this.blip(523, 523, 0.12, 'sine', 0.14);
        setTimeout(() => this.blip(659, 659, 0.12, 'sine', 0.14), 110);
        setTimeout(() => this.blip(784, 784, 0.2, 'sine', 0.16), 220);
        break;
      case 'gameover':
        this.blip(392, 392, 0.25, 'triangle', 0.16);
        setTimeout(() => this.blip(311, 311, 0.25, 'triangle', 0.16), 240);
        setTimeout(() => this.blip(233, 180, 0.5, 'triangle', 0.16), 480);
        break;
      default:
        break;
    }
  }

  /** A quiet four-note lantern lullaby, one note per call, called on a timer. */
  musicTick(dt) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.42;
    const scale = [220, 261.63, 329.63, 392, 440, 523.25];
    const note = scale[this.musicStep % scale.length];
    this.musicStep += 1;
    this.blip(note, note, 0.5, 'sine', 0.035);
  }
}
