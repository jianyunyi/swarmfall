// Local visual audit, independent of the external JPEG regeneration harness.
// Set PLAYWRIGHT_MODULE to an installed Playwright entry point when necessary.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { runPhoto } from '../game/src/photo.js';

const root = resolve('game');
const server = createServer((req, res) => {
  const path = resolve(root, '.' + new URL(req.url, 'http://local').pathname.replace(/\/$/, '/index.html'));
  if (!path.startsWith(root + '/')) { res.writeHead(403); res.end(); return; }
  try {
    res.setHeader('Content-Type', { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }[extname(path)] || 'application/octet-stream');
    res.end(readFileSync(path));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  for (const shot of JSON.parse(readFileSync('shots.json'))) {
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html${shot.query}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.swarmfallPhoto);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const state = await page.evaluate(() => window.swarmfallPhoto);
    const params = new URLSearchParams(shot.query);
    const node = runPhoto(params.get('shot'), params.get('seed'), Number(params.get('tick')) || undefined).state;
    assert.deepEqual(state, node);
    const framing = await page.evaluate(() => ({
      viewport: [innerWidth, innerHeight], scroll: [scrollX, scrollY], height: document.documentElement.scrollHeight,
      boxes: Object.fromEntries(['.frame', '.masthead', '.stage', '#game', '.controls-line'].map(s => {
        const { x, y, width, height, bottom } = document.querySelector(s).getBoundingClientRect();
        return [s, { x, y, width, height, bottom }];
      })),
    }));
    assert.ok(framing.boxes['.stage'].y >= 0 && framing.boxes['.controls-line'].bottom <= 800);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 85 });
    assert.ok(jpeg.length <= 262144);
    console.log(JSON.stringify({ name: shot.name, state, framing, bytes: jpeg.length }));
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); await new Promise(r => server.close(r)); }
