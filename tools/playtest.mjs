import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(new URL('../game', import.meta.url)));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = resolve(join(root, normalize(p)));
  if (!f.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { const s = statSync(f); res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(res); }
  catch { res.writeHead(404).end(); }
});
await new Promise((d) => server.listen(8125, d));
const browser = await chromium.launch({ executablePath: resolve(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'), args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:8125/', { waitUntil: 'load' });
await page.waitForTimeout(800);
// Start the game with a click on the canvas.
await page.mouse.click(640, 400);
await page.waitForTimeout(300);
console.log('state after click:', await page.evaluate(() => window.__lanternfall.state));
// Move + shoot for 6 seconds.
await page.mouse.move(900, 300);
await page.mouse.down();
await page.keyboard.down('d');
await page.waitForTimeout(3000);
await page.keyboard.up('d');
await page.keyboard.down('w');
await page.waitForTimeout(3000);
await page.mouse.up();
const s1 = await page.evaluate(() => ({ state: window.__lanternfall.state, score: window.__lanternfall.score, wave: window.__lanternfall.wave, enemies: window.__lanternfall.enemies.length, bullets: window.__lanternfall.bullets.length, lives: window.__lanternfall.lives }));
console.log('after 6s of play:', JSON.stringify(s1));
// Pause with P, verify frozen, resume.
await page.keyboard.press('p');
const paused = await page.evaluate(() => window.__lanternfall.state);
const sc0 = await page.evaluate(() => window.__lanternfall.score);
await page.waitForTimeout(1000);
const sc1 = await page.evaluate(() => window.__lanternfall.score);
console.log('paused:', paused, 'score frozen:', sc0 === sc1);
await page.keyboard.press('p');
console.log('resumed:', await page.evaluate(() => window.__lanternfall.state));
// Dash with Space: cooldown must engage.
await page.keyboard.press(' ');
console.log('dash cooldown engaged:', await page.evaluate(() => window.__lanternfall.player.dashCooldown > 0));
await browser.close();
server.close();
console.log('page errors:', errs.length ? errs.join(' | ') : 'none');
