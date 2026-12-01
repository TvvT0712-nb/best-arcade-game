// Take Lanternfall's screenshots with headless Chromium (Playwright) and run a
// quick smoke check that the game loads without console errors or failed
// requests. Usage: node tools/take-shots.mjs [port] — serves game/ itself.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../game', import.meta.url)));
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf-8'));
const port = Number(process.argv[2] ?? 8123);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname = url.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(root, normalize(pathname)));
  if (!file.startsWith(root + sep)) {
    res.writeHead(403).end();
    return;
  }
  let stat;
  try {
    stat = statSync(file);
  } catch {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(port, done));

const exe = process.env.CHROME_PATH ?? resolve(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
page.on('requestfailed', (req) => errors.push(`requestfailed: ${req.url()}`));

for (const shot of shots) {
  await page.goto(`http://localhost:${port}/${shot.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 82 });
  console.log(`shot ${shot.name} taken`);
}

// Smoke test: the live game (no ?shot) must boot and run frames with no errors.
await page.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
await page.waitForTimeout(2500);
const booted = await page.evaluate(() => {
  const canvas = document.getElementById('game');
  return canvas && canvas.width > 0 && canvas.height > 0;
});
console.log(`live game booted: ${booted}`);
await browser.close();
server.close();
if (errors.length > 0) {
  console.error('ERRORS:\n' + errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('no console errors, no failed requests');
}
