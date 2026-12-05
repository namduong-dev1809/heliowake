// Real-Chrome playtest: title -> set sail -> click-route jump -> survey -> rove -> relay refit ->
// codex -> flare -> epoch end chronicle -> new voyage. Fails on any console error or off-host request.
// Needs `node serve.ts --port 8093`. Usage (playwright-core in node_modules): node tools/playtest.mjs
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [], offhost = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('request', (r) => { if (!r.url().startsWith('http://localhost:8093/') && !r.url().startsWith('data:')) offhost.push(r.url()); });
const st = () => page.evaluate(() => { const s = window.__game.state; return { cycle: s.cycle, at: s.ship.at, side: s.ship.side, fuel: s.ship.fuel, pwr: s.ship.pwr, hull: s.ship.hull, cargo: s.ship.cargo, banked: s.ship.banked, parts: s.ship.parts, refits: s.refits.length, over: s.over, screen: window.__game.view.screen, log: s.log.at(-1).text }; });
const check = (cond, msg) => { console.log(cond ? 'ok  ' : 'FAIL', msg); if (!cond) process.exitCode = 1; };
const clickWorld = async (id) => { const p = await page.evaluate((i) => window.__game.worldScreenPos(i), id); await page.mouse.click(p.x, p.y); };

await page.goto('http://localhost:8093/?seed=3');
await page.waitForFunction(() => window.__game);
check((await st()).screen === 'title', 'title screen');
await page.mouse.click(640, 360);
check((await st()).screen === 'play', 'click sets sail');

// pick the cheapest unscanned world with a rover site
const target = await page.evaluate(() => {
  const s = window.__game.state;
  return s.worlds.filter((w) => w.site && w.band === 1 && w.kind !== 'ark').map((w) => w.id)[0];
});
await clickWorld(target);
check(await page.evaluate(() => window.__game.view.selected) === target, `click selects world ${target}`);
await page.waitForTimeout(300);
await clickWorld(target);
await page.waitForTimeout(1500);
let s = await st();
check(s.at === target && s.fuel < 75 && s.cycle > 0, `second click jumps (fuel ${s.fuel}, cycle ${s.cycle}) - ${s.log}`);
if (s.side !== 'sun') await page.keyboard.press('u');
await page.keyboard.press('s');
s = await st();
check(s.cargo > 0, `survey scan: cargo ${s.cargo} - ${s.log}`);
await page.keyboard.press('r');
check(await page.evaluate(() => !!window.__game.view.roverStage && !window.__game.view.roverStage.result), 'R opens the surface ops stage with the [1]/[2] call');
await page.waitForTimeout(300);
await page.screenshot({ path: '/tmp/claude-1000/pt-stage.png' });
await page.keyboard.press('1');
s = await st();
check(s.parts > 0 && s.hull === 10, `[1] banks the core: parts ${s.parts}, hull ${s.hull} - ${s.log}`);
await page.keyboard.press('Escape');
check(await page.evaluate(() => window.__game.view.roverStage === null), 'ESC closes the stage');

// back to Haven to bank and refit by clicking the dock chip
// sit out any warned flare in umbra first, as a careful captain would
// a flare warning shows the inline dilemma: [2] burns through sun-side, [1] dives into umbra
while (!(await page.evaluate(() => { const s = window.__game.state; const f = s.flares.find((x) => x.cycle > s.cycle); return f && f.cycle - s.cycle <= 2; }))) await page.keyboard.press('w');
await page.keyboard.press('2');
check((await st()).side === 'sun', '[2] on the flare card: burn through sun-side');
await page.keyboard.press('1');
check((await st()).side === 'umbra', '[1] on the flare card: dive into umbra');
while (await page.evaluate(() => { const s = window.__game.state; const f = s.flares.find((x) => x.cycle > s.cycle); return f && f.cycle - s.cycle <= 2; })) await page.keyboard.press('w');
await clickWorld(0); await page.waitForTimeout(200); await page.keyboard.press('j');
await page.waitForTimeout(1500);
s = await st();
check(s.at === 0 && s.banked > 0, `home to Haven banks: banked ${s.banked}`);
const chip = await page.evaluate(() => {
  const s = window.__game.state;
  const order = ['umbral_plating', 'wide_sails', 'long_ear'];
  return order.find((id) => !s.refits.includes(id));
});
const chipB = { umbral_plating: 1, wide_sails: 0, long_ear: 2 }[chip];
await page.mouse.click(10 + chipB * 197 + 95, 626 + 6 + 46 + 18);
s = await st();
check(s.refits >= 1, `dock click buys refit (${s.refits} fitted, parts ${s.parts}) - ${s.log}`);
await page.keyboard.press('Tab');
check((await st()).screen === 'codex' && await page.evaluate(() => window.__game.view.codexTab) === 'refit', 'Tab opens the pick-1-of-3 refit draft');
await page.screenshot({ path: '/tmp/claude-1000/pt-codex.png' });
const before = (await st()).refits;
if ((await st()).parts >= 2) { await page.keyboard.press('1'); check((await st()).refits === before + 1, `[1] picks the first draft card (${before} -> ${(await st()).refits})`); }
await page.keyboard.press('f');
check(await page.evaluate(() => window.__game.view.codexTab) === 'field', 'F flips to the field codex');
await page.keyboard.press('Tab');
check((await st()).screen === 'play', 'Tab closes codex');

// sit at Haven in umbra through a flare, then wait out the epoch
if ((await st()).side !== 'umbra') await page.keyboard.press('u');
let dodged = false;
for (let i = 0; i < 40 && !(await st()).over; i++) {
  await page.keyboard.press('w');
  const t = await st();
  if (/passed\. Sheltered/.test(t.log)) dodged = true;
}
check(dodged, 'a flare passes while sheltered in umbra');
s = await st();
check(s.over && s.hull === 10, `epoch ends (cycle ${s.cycle}, hull ${s.hull})`);
await page.waitForTimeout(2000);
check((await st()).screen === 'chronicle', 'chronicle shown at epoch end');
await page.screenshot({ path: '/tmp/claude-1000/pt-chronicle.png' });
await page.keyboard.press('n');
s = await st();
check(s.screen === 'play' && s.cycle === 0 && !s.over, 'N starts a new voyage');

// lose: fly sunlit through flares with the autopilot's opposite
await page.evaluate(() => { const st = window.__game.state; st.ship.hull = 2; st.ship.side = 'sun'; });
for (let i = 0; i < 12 && !(await st()).over; i++) await page.keyboard.press('w');
s = await st();
check(s.over && s.hull <= 0, `sunlit flare breaches a weak hull: LOST (hull ${s.hull})`);
await page.waitForTimeout(2000);
check((await st()).screen === 'chronicle', 'loss shows chronicle');
await page.keyboard.press('n');
check((await st()).cycle === 0, 'restart after loss');

check(errors.length === 0, `console errors: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
check(offhost.length === 0, `off-host requests: ${offhost.length} ${offhost.slice(0, 3).join(' ')}`);
await browser.close();
