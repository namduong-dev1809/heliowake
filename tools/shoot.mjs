// Renders the 4 screenshot scenes in real Chrome via playwright-core and saves JPEGs < 256 KiB.
// Needs `node serve.ts --port 8093` running. Usage: PW=<path to playwright-core> node tools/shoot.mjs [outdir] [seed]
import { statSync } from 'node:fs';
const pw = await import(process.env.PW || 'playwright-core');
const chromium = pw.chromium || pw.default.chromium;
const out = process.argv[2] || 'screenshots';
const seed = process.argv[3] || '7';
const scenes = [['1-cover', 'cover'], ['2-crisis', 'crisis'], ['3-codex', 'codex'], ['4-chronicle', 'chronicle']];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
for (const [file, shot] of scenes) {
  await page.goto(`http://localhost:8093/?shot=${shot}&seed=${seed}`);
  await page.waitForFunction(() => window.__game && window.__game.view.frozen, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  let q = 88, path;
  do {
    path = `${out}/${file}.jpg`;
    await page.screenshot({ path, type: 'jpeg', quality: q });
    q -= 6;
  } while (statSync(path).size > 250000 && q > 40);
  console.log(path, statSync(path).size, 'q', q + 6);
}
console.log('console errors:', errors.length, errors.slice(0, 5));
await browser.close();
