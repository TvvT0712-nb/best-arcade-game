// Lanternfall rendering: canvas art, HUD and screens. All art is drawn here —
// no image files, no fonts fetched, nothing leaves the page.
import { ARENA } from './config.js';
import { mulberry32 } from './random.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

const ENEMY_STYLE = {
  wisp: { body: '#a78bfa', core: '#ede9fe', glow: 'rgba(167,139,250,0.55)' },
  darter: { body: '#fb7185', core: '#fff1f2', glow: 'rgba(251,113,133,0.55)' },
  splitter: { body: '#fbbf24', core: '#fffbeb', glow: 'rgba(251,191,36,0.55)' },
  mini: { body: '#c4b5fd', core: '#f5f3ff', glow: 'rgba(196,181,253,0.5)' },
  bulwark: { body: '#94a3b8', core: '#f1f5f9', glow: 'rgba(148,163,184,0.5)' },
};

/** A soft radial glow sprite, pre-rendered once and stamped wherever light is. */
function makeGlow(color) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.4, color.replace(',0.55)', ',0.22)').replace(',0.5)', ',0.2)'));
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.1, y + s * 0.1, x - s * 0.6, y - s * 0.8, x, y - s * 0.15);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 0.8, x + s * 1.1, y + s * 0.1, x, y + s * 0.9);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.glowGold = makeGlow('rgba(255,190,80,0.55)');
    this.glowCyan = makeGlow('rgba(127,231,255,0.5)');
    this.glowViolet = makeGlow('rgba(167,139,250,0.5)');
    const rng = mulberry32(1234);
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: rng() * ARENA.w,
        y: rng() * ARENA.h,
        r: 0.6 + rng() * 1.4,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }

  resize() {
    const scale = Math.min(
      window.innerWidth / ARENA.w,
      window.innerHeight / ARENA.h,
    );
    const w = Math.floor(ARENA.w * scale);
    const h = Math.floor(ARENA.h * scale);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.scale = w / ARENA.w;
  }

  draw(game, ui) {
    this.resize();
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.drawField(ctx, game, game.state !== 'title');
    if (game.state === 'playing' || game.state === 'paused' || game.state === 'over') {
      this.drawHud(ctx, game, ui);
    }
    if (game.waveBanner > 0 && game.state === 'playing') this.drawWaveBanner(ctx, game);
    if (game.state === 'title') this.drawTitle(ctx, game, ui);
    if (game.state === 'paused') this.drawPaused(ctx);
    if (game.state === 'over') this.drawGameOver(ctx, game);
  }

  /** The title screen: a live demo game plays behind the title panel. */
  drawTitleScreen(demo, ui) {
    this.resize();
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.drawField(ctx, demo, true);
    this.drawTitle(ctx, demo, ui);
  }

  /** The field alone: background, embers, enemies, bolts, sparks, keeper. */
  drawField(ctx, game, withPlayer) {
    this.drawBackground(ctx, game.time);
    for (const ember of game.embers) this.drawEmber(ctx, ember);
    for (const enemy of game.enemies) this.drawEnemy(ctx, enemy);
    for (const bullet of game.bullets) this.drawBullet(ctx, bullet);
    for (const spark of game.sparks) this.drawSpark(ctx, spark);
    if (withPlayer) this.drawPlayer(ctx, game);
  }

  drawBackground(ctx, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, ARENA.h);
    gradient.addColorStop(0, '#0b1026');
    gradient.addColorStop(0.55, '#141a3a');
    gradient.addColorStop(1, '#0a0d20');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    ctx.fillStyle = '#e2e8f0';
    for (const star of this.stars) {
      ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(time * 0.7 + star.twinkle));
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A faint ringed horizon the keeper defends.
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ARENA.w / 2, ARENA.h / 2, 236, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawPlayer(ctx, game) {
    const p = game.player;
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 12) % 2 === 0;
    ctx.drawImage(this.glowCyan, p.x - 52, p.y - 52, 104, 104);
    if (blink) return;
    // Aim line: a short, faint thread from the lantern toward the mouse.
    ctx.strokeStyle = 'rgba(127,231,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.aim) * 34, p.y + Math.sin(p.aim) * 34);
    ctx.stroke();
    // Hooded keeper: cloak triangle, face, and the lantern itself.
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(p.x - p.r, p.y + p.r * 0.7);
    ctx.lineTo(p.x, p.y - p.r * 1.5);
    ctx.lineTo(p.x + p.r, p.y + p.r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.aim) * 10, p.y + Math.sin(p.aim) * 10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Dash readiness ring.
    if (p.dashCooldown > 0) {
      ctx.strokeStyle = 'rgba(226,232,240,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.dashCooldown / 1.15));
      ctx.stroke();
    }
  }

  drawEnemy(ctx, enemy) {
    const style = ENEMY_STYLE[enemy.type];
    const flash = enemy.flash > 0;
    ctx.drawImage(this.glowViolet, enemy.x - enemy.r * 2.4, enemy.y - enemy.r * 2.4, enemy.r * 4.8, enemy.r * 4.8);
    ctx.fillStyle = flash ? '#ffffff' : style.body;
    ctx.strokeStyle = style.core;
    ctx.lineWidth = 2;
    if (enemy.type === 'darter') {
      const angle = Math.atan2(enemy.y - ARENA.h / 2, enemy.x - ARENA.w / 2);
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(enemy.r * 1.3, 0);
      ctx.lineTo(-enemy.r, enemy.r * 0.8);
      ctx.lineTo(-enemy.r * 0.4, 0);
      ctx.lineTo(-enemy.r, -enemy.r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (enemy.type === 'bulwark') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + enemy.age * 0.25;
        const px = enemy.x + Math.cos(a) * enemy.r;
        const py = enemy.y + Math.sin(a) * enemy.r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Health pips above the shell.
      for (let i = 0; i < enemy.maxHp; i++) {
        ctx.fillStyle = i < enemy.hp ? '#f8fafc' : 'rgba(248,250,252,0.25)';
        ctx.fillRect(enemy.x - enemy.maxHp * 5 + i * 10, enemy.y - enemy.r - 12, 7, 4);
      }
    } else if (enemy.type === 'splitter') {
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = style.core;
      ctx.beginPath();
      ctx.arc(enemy.x - enemy.r * 0.35, enemy.y, enemy.r * 0.22, 0, Math.PI * 2);
      ctx.arc(enemy.x + enemy.r * 0.35, enemy.y, enemy.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Wisp / mini: a round ghost with two eyes and a trailing tail.
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(enemy.x - enemy.r * 0.32, enemy.y - enemy.r * 0.15, enemy.r * 0.16, 0, Math.PI * 2);
      ctx.arc(enemy.x + enemy.r * 0.32, enemy.y - enemy.r * 0.15, enemy.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBullet(ctx, bullet) {
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEmber(ctx, ember) {
    const pulse = 1 + 0.18 * Math.sin(ember.bob);
    const size = 9 * pulse;
    ctx.drawImage(this.glowGold, ember.x - 26, ember.y - 26, 52, 52);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(ember.x, ember.y - size);
    ctx.lineTo(ember.x + size * 0.7, ember.y);
    ctx.lineTo(ember.x, ember.y + size);
    ctx.lineTo(ember.x - size * 0.7, ember.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSpark(ctx, spark) {
    ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, game, ui) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Score, top centre, big and bright.
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(game.score).padStart(6, '0'), ARENA.w / 2, 10);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('SCORE', ARENA.w / 2, 46);
    // Wave, top left.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`WAVE ${game.wave}`, 18, 14);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`BEST ${Math.max(game.best, game.score)}`, 18, 42);
    // Lives, top right, as hearts.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('LIVES', ARENA.w - 18, 14);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < game.lives ? '#fb7185' : 'rgba(251,113,133,0.22)';
      heartPath(ctx, ARENA.w - 30 - i * 30, 44, 9);
      ctx.fill();
    }
    // Combo multiplier under the score, only when it pays.
    if (game.multiplier() > 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.font = `800 18px ${FONT}`;
      ctx.fillText(`COMBO x${game.multiplier()}`, ARENA.w / 2, 62);
    }
    // Dash readiness, bottom left; mute state, bottom right.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('DASH [SPACE]', 18, ARENA.h - 26);
    ctx.fillStyle = game.player.dashCooldown <= 0 ? '#7fe7ff' : '#475569';
    ctx.fillRect(18, ARENA.h - 12, 90 * (1 - Math.max(0, game.player.dashCooldown) / 1.15), 5);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748b';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(ui.muted ? 'MUTED [M]' : 'M mute · P pause', ARENA.w - 18, ARENA.h - 24);
  }

  drawWaveBanner(ctx, game) {
    const alpha = Math.min(1, game.waveBanner);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText(`WAVE ${game.wave}`, ARENA.w / 2, ARENA.h / 2 - 40);
    ctx.fillStyle = '#fbbf24';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('the dusk is coming — hold the light', ARENA.w / 2, ARENA.h / 2 + 8);
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'top';
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,12,30,0.82)';
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
  }

  drawTitle(ctx, game, ui) {
    ctx.fillStyle = 'rgba(5,8,20,0.55)';
    ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    this.panel(ctx, ARENA.w / 2 - 330, 92, 660, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde68a';
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText('LANTERNFALL', ARENA.w / 2, 118);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('You are the last keeper of the lantern.', ARENA.w / 2, 190);
    ctx.fillText('The dusk wisps are coming for its light.', ARENA.w / 2, 216);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('WASD / arrows — move      Mouse — aim      Click / hold — shoot light', ARENA.w / 2, 268);
    ctx.fillText('SPACE — dash through danger      P — pause      M — mute', ARENA.w / 2, 294);
    ctx.fillStyle = '#fbbf24';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('Kill wisps, grab their embers — chained kills raise your score multiplier.', ARENA.w / 2, 332);
    ctx.fillText('A touch costs a life. Three lives. Hold the light as long as you can.', ARENA.w / 2, 356);
    ctx.fillStyle = '#7fe7ff';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('CLICK or press ENTER to begin', ARENA.w / 2, 414);
    if (ui.best > 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(`BEST SCORE ${ui.best}`, ARENA.w / 2, 452);
    }
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(5,8,20,0.6)';
    ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('PAUSED', ARENA.w / 2, ARENA.h / 2 - 30);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Press P to keep playing', ARENA.w / 2, ARENA.h / 2 + 24);
  }

  drawGameOver(ctx, game) {
    ctx.fillStyle = 'rgba(5,8,20,0.72)';
    ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    this.panel(ctx, ARENA.w / 2 - 300, 130, 600, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fb7185';
    ctx.font = `800 46px ${FONT}`;
    ctx.fillText('THE LIGHT GOES OUT', ARENA.w / 2, 158);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('FINAL SCORE', ARENA.w / 2, 226);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText(String(game.finalScore), ARENA.w / 2, 248);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`Wave reached: ${game.wave}      Best: ${game.best}`, ARENA.w / 2, 322);
    ctx.fillStyle = '#7fe7ff';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('Press R or click to light the lantern again', ARENA.w / 2, 386);
  }
}
